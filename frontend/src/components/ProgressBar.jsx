import React from 'react';

function ProgressBar({ percentage, label, showPercent }) {
    return (
        <div className="flex flex-col gap-2 w-full">
            {(label || showPercent) && (
                <div className="flex justify-between text-xs font-semibold text-muted-foreground">
                    {label && <span>{label}</span>}
                    {showPercent && <span>{Math.round(percentage)}%</span>}
                </div>
            )}
            <div className="progress-bar" role="progressbar" aria-label={label || "Progress"} aria-valuenow={Math.round(percentage)} aria-valuemin={0} aria-valuemax={100}>
                <div
                    className="progress-fill"
                    style={{ width: `${percentage}%` }}
                ></div>
            </div>
        </div>
    );
}

export default ProgressBar;
