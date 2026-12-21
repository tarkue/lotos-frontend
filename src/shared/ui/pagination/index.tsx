"use client";
import { useState } from "react";
import Arrow from "./ui/arrow";
import Dots from "./ui/dots";
import NumberList from "./ui/number-list";

interface NumberListProps {
  total: number;
  selected?: number | null;
  onSelect?: (el: number) => void;
}

const Pagination = ({ total, onSelect, selected }: NumberListProps) => {
  const [page, setPage] = useState(1);
  const currentPage = selected ?? page;
  const selectedNumber = Math.min(
    total,
    Math.max(1, Number.isFinite(currentPage) ? Math.trunc(currentPage) : 1),
  );

  const onClick = (nextPage: number) => {
    if (nextPage < 1 || nextPage > total || nextPage === selectedNumber) return;
    if (selected == null) setPage(nextPage);
    onSelect?.(nextPage);
  };

  if (total <= 1) return <></>;

  return (
    <div className="flex gap-1 sm:gap-4 justify-center items-center w-full">
      <Arrow
        variant="left"
        onClick={() => onClick(selectedNumber - 1)}
        disabled={selectedNumber < 2}
      />
      <Dots
        reverse
        view={total > 4 && total - selectedNumber < 3}
        value={1}
        onClick={onClick}
      />
      <NumberList
        total={total}
        selectedNumber={selectedNumber}
        onClick={onClick}
      />
      <Dots
        view={total > 4 && total - selectedNumber > 2}
        value={total}
        onClick={onClick}
      />
      <Arrow
        variant="right"
        onClick={() => onClick(selectedNumber + 1)}
        disabled={total === selectedNumber}
      />
    </div>
  );
};

export default Pagination;
