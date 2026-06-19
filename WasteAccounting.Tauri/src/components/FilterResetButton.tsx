import { Button } from "./ui/button";

interface FilterResetButtonProps {
  onClick: () => void;
  className?: string;
}

export function FilterResetButton({ onClick, className }: FilterResetButtonProps) {
  return (
    <Button type="button" variant="secondary" className={className} onClick={onClick}>
      Сброс
    </Button>
  );
}
