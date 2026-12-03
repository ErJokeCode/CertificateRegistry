"use client";

import Link from "next/link";
import { SwitchTheme } from "~~/components/SwitchTheme";

export const Footer = () => (
  <footer className="border-t border-base-300 bg-base-100 px-4 py-6 text-sm">
    <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4">
      <p className="m-0 opacity-65">Реестр подлинности сертификатов · учебный DApp</p>
      <div className="flex items-center gap-4">
        <Link href="/" className="link link-hover">
          Проверка
        </Link>
        <Link href="/manage" className="link link-hover">
          Управление
        </Link>
        <SwitchTheme />
      </div>
    </div>
  </footer>
);
