import * as React from "react"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { cn } from "@/lib/utils"

interface NeoPaginationProps {
    currentPage: number;
    totalPages: number;
    onPageChange: (page: number) => void;
    className?: string;
}

export function NeoPagination({
    currentPage,
    totalPages,
    onPageChange,
    className
}: NeoPaginationProps) {
    if (totalPages <= 1) return null;

    const renderPageNumbers = () => {
        const pages = [];
        const maxVisiblePages = 5;

        let startPage = Math.max(1, currentPage - Math.floor(maxVisiblePages / 2));
        let endPage = Math.min(totalPages, startPage + maxVisiblePages - 1);

        if (endPage - startPage + 1 < maxVisiblePages) {
            startPage = Math.max(1, endPage - maxVisiblePages + 1);
        }

        for (let i = startPage; i <= endPage; i++) {
            pages.push(
                <button
                    key={i}
                    onClick={() => onPageChange(i)}
                    className={cn(
                        "min-w-[40px] h-[40px] flex items-center justify-center font-black transition-all duration-200 border-4 border-black dark:border-white shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]",
                        currentPage === i
                            ? "bg-black text-white dark:bg-zinc-100 dark:text-black"
                            : "bg-white text-black dark:bg-zinc-900 dark:text-white hover:translate-x-[1px] hover:translate-y-[1px] hover:shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]"
                    )}
                >
                    {i}
                </button>
            );
        }
        return pages;
    };

    return (
        <nav className={cn("flex items-center justify-center gap-1.5 py-2 px-1", className)}>
            <button
                type="button"
                onClick={() => onPageChange(currentPage - 1)}
                disabled={currentPage === 1}
                aria-label="Página anterior"
                className={cn(
                    "h-7 w-7 flex items-center justify-center rounded-md border border-zinc-200 dark:border-zinc-700 transition-colors",
                    "bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-200",
                    "hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-35 disabled:cursor-not-allowed"
                )}
            >
                <ChevronLeft className="h-3.5 w-3.5" />
            </button>

            <div className="flex items-center justify-center gap-1">
                {renderPageNumbers().map((pageButton) => {
                    const pageNum = (pageButton as React.ReactElement).key;
                    const isActive = currentPage === Number(pageNum);

                    return (
                        <button
                            type="button"
                            key={pageNum}
                            onClick={() => onPageChange(Number(pageNum))}
                            className={cn(
                                "h-7 min-w-[28px] px-1.5 flex items-center justify-center rounded-md font-semibold text-[11px] transition-colors border",
                                isActive
                                    ? "bg-zinc-900 text-white border-zinc-900 dark:bg-white dark:text-zinc-900 dark:border-white"
                                    : "bg-white text-zinc-600 border-zinc-200 hover:bg-zinc-100 dark:bg-zinc-900 dark:text-zinc-300 dark:border-zinc-700 dark:hover:bg-zinc-800"
                            )}
                        >
                            {pageNum}
                        </button>
                    );
                })}
            </div>

            <button
                type="button"
                onClick={() => onPageChange(currentPage + 1)}
                disabled={currentPage === totalPages}
                aria-label="Próxima página"
                className={cn(
                    "h-7 w-7 flex items-center justify-center rounded-md border border-zinc-200 dark:border-zinc-700 transition-colors",
                    "bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-200",
                    "hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-35 disabled:cursor-not-allowed"
                )}
            >
                <ChevronRight className="h-3.5 w-3.5" />
            </button>
        </nav>
    );
}
