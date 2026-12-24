import React from 'react';

interface TooltipProps {
    content: string;
    children: React.ReactNode;
}

export default function Tooltip({ content, children }: TooltipProps) {
    return (
        <div
            className="[@media(hover:hover)_and_(pointer:fine)]:tooltip [@media(hover:hover)_and_(pointer:fine)]:tooltip-top inline-flex items-center cursor-help"
            data-tip={content}
            title={content}
        >
            {children}
        </div>
    );
}
