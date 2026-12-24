'use client';

import React from 'react';
import { LayoutDashboard, Target, Plus, Settings, ScanLine } from 'lucide-react';
import { TouchButton } from './TouchButton';
import Link from 'next/link';

interface BottomNavProps {
    activePage?: 'dashboard' | 'settings';
    onAddClick?: () => void;
    onBudgetClick?: () => void;
    onScanClick?: () => void;
}

interface NavItemProps {
    icon: React.ReactNode;
    label: string;
    isActive?: boolean;
    onClick?: () => void;
    href?: string;
}

function NavItem({ icon, label, isActive, onClick, href }: NavItemProps) {
    const content = (
        <span className="relative flex flex-col items-center justify-center gap-0.5 h-full w-full">
            {isActive && (
                <span
                    className="absolute top-0 w-5 h-0.5 rounded-full bg-primary"
                    aria-hidden="true"
                />
            )}
            <span className="transition-transform duration-150">
                {icon}
            </span>
            <span className={`text-[10px] leading-none ${isActive ? 'font-semibold text-primary' : 'font-medium'}`}>
                {label}
            </span>
        </span>
    );

    const baseClass = `flex flex-col items-center justify-center flex-1 h-full transition-colors duration-150 ${
        isActive ? 'text-primary' : 'text-base-content/55 hover:text-base-content/85'
    }`;

    if (href) {
        return (
            <Link href={href} className={baseClass} aria-current={isActive ? 'page' : undefined}>
                {content}
            </Link>
        );
    }

    return (
        <TouchButton className={`${baseClass} bg-transparent border-none outline-none`} onTap={onClick}>
            {content}
        </TouchButton>
    );
}

export default function BottomNav({ activePage, onAddClick, onBudgetClick, onScanClick }: BottomNavProps) {
    return (
        <nav
            className="md:hidden fixed bottom-0 left-0 right-0 z-[900] flex items-stretch transform-gpu bg-[var(--card-bg)]/95 backdrop-blur-md border-t border-[var(--border-color)]"
            style={{
                height: 'calc(52px + env(safe-area-inset-bottom, 0px))',
                paddingBottom: 'env(safe-area-inset-bottom, 0px)',
                paddingLeft: 'env(safe-area-inset-left, 0px)',
                paddingRight: 'env(safe-area-inset-right, 0px)',
            }}
            aria-label="Mobile navigation"
        >
            {/* 1 — Dashboard */}
            <NavItem
                href="/dashboard"
                icon={<LayoutDashboard size={18} strokeWidth={activePage === 'dashboard' ? 2.2 : 1.8} />}
                label="Dashboard"
                isActive={activePage === 'dashboard'}
            />

            {/* 2 — Budget */}
            <NavItem
                icon={<Target size={18} strokeWidth={1.8} />}
                label="Budget"
                onClick={onBudgetClick}
            />

            {/* 3 — Add (center) */}
            <div className="flex items-center justify-center flex-1">
                <TouchButton
                    className="flex items-center justify-center rounded-full bg-primary text-primary-content border-none outline-none cursor-pointer shadow-md shadow-primary/25 active:scale-92 transition-transform duration-150"
                    style={{
                        width: '38px',
                        height: '38px',
                    }}
                    onTap={onAddClick}
                    aria-label="Add Transaction"
                    data-testid="bottom-nav-add-button"
                >
                    <Plus size={20} strokeWidth={2.2} />
                </TouchButton>
            </div>

            {/* 4 — Scan */}
            <NavItem
                icon={<ScanLine size={18} strokeWidth={1.8} />}
                label="Scan"
                onClick={onScanClick}
                href={onScanClick ? undefined : '/dashboard?scan=1'}
            />

            {/* 5 — Settings */}
            <NavItem
                href="/settings"
                icon={<Settings size={18} strokeWidth={activePage === 'settings' ? 2.2 : 1.8} />}
                label="Settings"
                isActive={activePage === 'settings'}
            />
        </nav>
    );
}
