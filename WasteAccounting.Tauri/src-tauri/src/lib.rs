use flate2::read::GzDecoder;
use reqwest::Method;
use reqwest::multipart;
use serde::Serialize;
use std::fs::File;
use std::io::Read;
use std::io::Cursor;
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use tauri::Manager;

const API_BASE: &str = "http://178.57.217.79:8080/api/v1";

#[derive(Default)]
struct ApiState {
    token: Mutex<Option<String>>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct ApiResult {
    ok: bool,
    status: u16,
    body: String,
}

fn read_gz_bytes(bytes: &[u8]) -> Result<String, String> {
    let mut decoder = GzDecoder::new(Cursor::new(bytes));
    let mut text = String::new();
    decoder
        .read_to_string(&mut text)
        .map_err(|error| format!("Не удалось распаковать справочник ФККО: {error}"))?;
    Ok(text)
}

fn load_fkko_embedded() -> Result<String, String> {
    read_gz_bytes(include_bytes!("../resources/fkko_ecodesk.json.gz"))
}

#[tauri::command]
fn load_fkko_catalog() -> Result<String, String> {
    load_fkko_embedded()
}

#[tauri::command]
fn set_api_token(token: Option<String>, state: tauri::State<'_, ApiState>) {
    let mut guard = state.token.lock().expect("token lock poisoned");
    *guard = token.filter(|value| !value.is_empty());
}

#[tauri::command]
async fn api_request(
    method: String,
    path: String,
    body: Option<String>,
    idempotency_key: Option<String>,
    state: tauri::State<'_, ApiState>,
) -> Result<ApiResult, String> {
    let parsed_method = Method::from_bytes(method.as_bytes())
        .map_err(|_| format!("Unsupported HTTP method: {method}"))?;

    let url = if path.starts_with("http") {
        path
    } else {
        format!(
            "{}/{}",
            API_BASE.trim_end_matches('/'),
            path.trim_start_matches('/')
        )
    };

    let client = reqwest::Client::new();
    let mut request = client.request(parsed_method, url);
    request = request.header("Accept", "application/json");

    if let Some(token) = state.token.lock().expect("token lock poisoned").clone() {
        request = request.bearer_auth(token);
    }

    if let Some(key) = idempotency_key.filter(|value| !value.is_empty()) {
        request = request.header("Idempotency-Key", key);
    }

    if let Some(payload) = body {
        request = request
            .header("Content-Type", "application/json")
            .body(payload);
    }

    let response = request
        .send()
        .await
        .map_err(|error| format!("Сеть недоступна: {error}"))?;

    let status = response.status().as_u16();
    let body = response
        .text()
        .await
        .map_err(|error| format!("Не удалось прочитать ответ: {error}"))?;

    Ok(ApiResult {
        ok: (200..300).contains(&status),
        status,
        body,
    })
}

#[tauri::command]
async fn export_file_bytes(
    app: tauri::AppHandle,
    filename: String,
    bytes: Vec<u8>,
) -> Result<Option<String>, String> {
    use tauri_plugin_dialog::DialogExt;

    let ext = filename
        .rsplit('.')
        .next()
        .unwrap_or("")
        .to_lowercase();

    let mut dialog = app.dialog().file().set_file_name(&filename);
    match ext.as_str() {
        "xlsx" => {
            dialog = dialog.add_filter("Excel", &["xlsx"]);
        }
        "doc" | "docx" => {
            dialog = dialog.add_filter("Word", &["doc", "docx"]);
        }
        "pdf" => {
            dialog = dialog.add_filter("PDF", &["pdf"]);
        }
        "csv" => {
            dialog = dialog.add_filter("Таблица", &["csv"]);
        }
        _ => {}
    }

    let picked = dialog.blocking_save_file();
    let Some(path) = picked else {
        return Ok(None);
    };

    let path = path
        .into_path()
        .map_err(|error| format!("Некорректный путь: {error}"))?;
    std::fs::write(&path, bytes)
        .map_err(|error| format!("Не удалось сохранить файл: {error}"))?;
    Ok(Some(path.to_string_lossy().to_string()))
}

fn app_storage_root(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    app.path()
        .app_data_dir()
        .map(|path| path.join("EcoDesk"))
        .map_err(|error| format!("Каталог данных: {error}"))
}

fn sanitize_file_stem(value: &str) -> String {
    let stem: String = value
        .chars()
        .map(|c| {
            if c.is_ascii_alphanumeric() || c == '-' || c == '_' {
                c
            } else {
                '_'
            }
        })
        .collect();
    if stem.is_empty() {
        "batch".into()
    } else {
        stem
    }
}

fn ensure_subdir(app: &tauri::AppHandle, subfolder: &str) -> Result<PathBuf, String> {
    let dir = app_storage_root(app)?.join(subfolder);
    std::fs::create_dir_all(&dir).map_err(|error| format!("Не удалось создать каталог: {error}"))?;
    Ok(dir)
}

#[tauri::command]
fn store_batch_document(
    app: tauri::AppHandle,
    source_path: String,
    batch_code: String,
    doc_kind: String,
) -> Result<String, String> {
    let source = Path::new(&source_path);
    if !source.exists() {
        return Err(format!("Файл не найден: {source_path}"));
    }

    let ext = source
        .extension()
        .and_then(|value| value.to_str())
        .unwrap_or("bin");
    let suffix = match doc_kind.as_str() {
        "confirming" => "подтверждение",
        "reception_act" => "акт",
        _ => "документ",
    };
    let file_name = format!("{}_{suffix}.{ext}", sanitize_file_stem(&batch_code));
    let dest = ensure_subdir(&app, "documents")?.join(file_name);

    std::fs::copy(source, &dest).map_err(|error| format!("Не удалось скопировать файл: {error}"))?;
    Ok(dest.to_string_lossy().to_string())
}

#[tauri::command]
fn save_document_bytes(
    app: tauri::AppHandle,
    filename: String,
    bytes: Vec<u8>,
    subfolder: String,
) -> Result<String, String> {
    let safe_name = Path::new(&filename)
        .file_name()
        .and_then(|value| value.to_str())
        .unwrap_or("document.bin");
    let dest = ensure_subdir(&app, &subfolder)?.join(safe_name);
    std::fs::write(&dest, bytes).map_err(|error| format!("Не удалось сохранить файл: {error}"))?;
    Ok(dest.to_string_lossy().to_string())
}

#[tauri::command]
async fn open_document(path: String) -> Result<(), String> {
    let target = Path::new(&path);
    if !target.exists() {
        return Err("Файл не найден на этом компьютере".into());
    }
    tauri_plugin_opener::open_path(target, None::<&str>)
        .map_err(|error| format!("Не удалось открыть файл: {error}"))
}

#[tauri::command]
async fn api_download_document(
    batch_id: u64,
    doc_id: u64,
    file_name: Option<String>,
    state: tauri::State<'_, ApiState>,
) -> Result<String, String> {
    let url = format!(
        "{}/accounting/batches/{batch_id}/documents/{doc_id}/download",
        API_BASE.trim_end_matches('/')
    );

    let client = reqwest::Client::new();
    let mut request = client.get(url);
    if let Some(token) = state.token.lock().expect("token lock poisoned").clone() {
        request = request.bearer_auth(token);
    }

    let response = request
        .send()
        .await
        .map_err(|error| format!("Сеть недоступна: {error}"))?;

    if !response.status().is_success() {
        let status = response.status().as_u16();
        let body = response.text().await.unwrap_or_default();
        return Err(format!("Ошибка загрузки ({status}): {body}"));
    }

    let bytes = response
        .bytes()
        .await
        .map_err(|error| format!("Не удалось прочитать файл: {error}"))?;

    let safe_name = file_name
        .filter(|value| !value.trim().is_empty())
        .unwrap_or_else(|| format!("document_{doc_id}.bin"));
    let safe_name = safe_name
        .replace(['/', '\\', ':', '*', '?', '"', '<', '>', '|'], "_");

    let base = std::env::var("APPDATA")
        .map(PathBuf::from)
        .unwrap_or_else(|_| PathBuf::from("."));
    let dir = base.join("EcoDesk").join("downloads");
    std::fs::create_dir_all(&dir)
        .map_err(|error| format!("Не удалось создать папку загрузок: {error}"))?;

    let target = dir.join(&safe_name);
    std::fs::write(&target, bytes)
        .map_err(|error| format!("Не удалось сохранить файл: {error}"))?;

    target
        .to_str()
        .map(|value| value.to_string())
        .ok_or_else(|| "Некорректный путь к файлу".into())
}

#[tauri::command]
async fn api_upload_report(
    file_name: String,
    bytes: Vec<u8>,
    report_type: String,
    title: String,
    date_from: Option<String>,
    date_to: Option<String>,
    idempotency_key: Option<String>,
    state: tauri::State<'_, ApiState>,
) -> Result<ApiResult, String> {
    let part = multipart::Part::bytes(bytes)
        .file_name(file_name)
        .mime_str("application/octet-stream")
        .map_err(|error| format!("Файл: {error}"))?;

    let mut form = multipart::Form::new()
        .text("report_type", report_type)
        .text("title", title)
        .part("file", part);

    if let Some(from) = date_from.filter(|v| !v.is_empty()) {
        form = form.text("date_from", from);
    }
    if let Some(to) = date_to.filter(|v| !v.is_empty()) {
        form = form.text("date_to", to);
    }

    let url = format!("{}/reporting/reports", API_BASE.trim_end_matches('/'));
    let client = reqwest::Client::new();
    let mut request = client.post(url).multipart(form);
    if let Some(token) = state.token.lock().expect("token lock poisoned").clone() {
        request = request.bearer_auth(token);
    }
    if let Some(key) = idempotency_key.filter(|value| !value.is_empty()) {
        request = request.header("Idempotency-Key", key);
    }

    let response = request
        .send()
        .await
        .map_err(|error| format!("Сеть недоступна: {error}"))?;

    let status = response.status().as_u16();
    let body = response
        .text()
        .await
        .map_err(|error| format!("Не удалось прочитать ответ: {error}"))?;

    Ok(ApiResult {
        ok: (200..300).contains(&status),
        status,
        body,
    })
}

#[tauri::command]
async fn api_download_report(
    report_id: u64,
    file_name: Option<String>,
    state: tauri::State<'_, ApiState>,
) -> Result<String, String> {
    let url = format!(
        "{}/reporting/reports/{report_id}/download",
        API_BASE.trim_end_matches('/')
    );

    let client = reqwest::Client::new();
    let mut request = client.get(url);
    if let Some(token) = state.token.lock().expect("token lock poisoned").clone() {
        request = request.bearer_auth(token);
    }

    let response = request
        .send()
        .await
        .map_err(|error| format!("Сеть недоступна: {error}"))?;

    if !response.status().is_success() {
        let status = response.status().as_u16();
        let body = response.text().await.unwrap_or_default();
        return Err(format!("Ошибка загрузки ({status}): {body}"));
    }

    let bytes = response
        .bytes()
        .await
        .map_err(|error| format!("Не удалось прочитать файл: {error}"))?;

    let safe_name = file_name
        .filter(|value| !value.trim().is_empty())
        .unwrap_or_else(|| format!("report_{report_id}.bin"));
    let safe_name = safe_name.replace(['/', '\\', ':', '*', '?', '"', '<', '>', '|'], "_");

    let base = std::env::var("APPDATA")
        .map(PathBuf::from)
        .unwrap_or_else(|_| PathBuf::from("."));
    let dir = base.join("EcoDesk").join("reports");
    std::fs::create_dir_all(&dir)
        .map_err(|error| format!("Не удалось создать папку отчётов: {error}"))?;

    let target = dir.join(&safe_name);
    std::fs::write(&target, bytes)
        .map_err(|error| format!("Не удалось сохранить файл: {error}"))?;

    target
        .to_str()
        .map(|value| value.to_string())
        .ok_or_else(|| "Некорректный путь к файлу".into())
}

#[tauri::command]
async fn api_upload_document(
    batch_id: u64,
    file_path: String,
    document_type: String,
    state: tauri::State<'_, ApiState>,
) -> Result<ApiResult, String> {
    let path = Path::new(&file_path);
    if !path.exists() {
        return Err(format!("Файл не найден: {file_path}"));
    }

    let bytes = std::fs::read(path).map_err(|error| format!("Не удалось прочитать файл: {error}"))?;
    let file_name = path
        .file_name()
        .and_then(|value| value.to_str())
        .unwrap_or("document.bin")
        .to_string();

    let part = multipart::Part::bytes(bytes)
        .file_name(file_name)
        .mime_str("application/octet-stream")
        .map_err(|error| format!("Файл: {error}"))?;

    let form = multipart::Form::new()
        .text("document_type", document_type)
        .part("file", part);

    let url = format!(
        "{}/accounting/batches/{batch_id}/documents",
        API_BASE.trim_end_matches('/')
    );

    let client = reqwest::Client::new();
    let mut request = client.post(url).multipart(form);
    if let Some(token) = state.token.lock().expect("token lock poisoned").clone() {
        request = request.bearer_auth(token);
    }

    let response = request
        .send()
        .await
        .map_err(|error| format!("Сеть недоступна: {error}"))?;

    let status = response.status().as_u16();
    let body = response
        .text()
        .await
        .map_err(|error| format!("Не удалось прочитать ответ: {error}"))?;

    Ok(ApiResult {
        ok: (200..300).contains(&status),
        status,
        body,
    })
}

#[tauri::command]
fn exit_app(app: tauri::AppHandle) {
    app.exit(0);
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .manage(ApiState::default())
        .setup(|app| {
            if let Some(window) = app.webview_windows().values().next() {
                let _ = window.maximize();
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            set_api_token,
            api_request,
            load_fkko_catalog,
            export_file_bytes,
            store_batch_document,
            save_document_bytes,
            open_document,
            api_upload_document,
            api_download_document,
            api_upload_report,
            api_download_report,
            exit_app
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
