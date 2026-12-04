"use client";

import { type ChangeEvent, type SubmitEvent, useState } from "react";
import Link from "next/link";
import { useScaffoldReadContract, useTargetNetwork } from "~~/hooks/scaffold-eth";
import { formatIssueDate, parseCertificateId, sha256File } from "~~/utils/certificate";

export default function Home() {
  const { targetNetwork } = useTargetNetwork();
  const [idInput, setIdInput] = useState("");
  const [checkedId, setCheckedId] = useState<bigint>();
  const [fileHash, setFileHash] = useState<`0x${string}`>();
  const [fileName, setFileName] = useState("");
  const [hashing, setHashing] = useState(false);
  const [error, setError] = useState("");

  const { data: issuer } = useScaffoldReadContract({ contractName: "CertificateRegistry", functionName: "issuer" });
  const { data: certificate, isLoading: loadingCertificate } = useScaffoldReadContract({
    contractName: "CertificateRegistry",
    functionName: "getCertificate",
    args: [checkedId],
    query: { enabled: checkedId !== undefined },
    watch: true,
  });
  const { data: verified, isLoading: loadingVerification } = useScaffoldReadContract({
    contractName: "CertificateRegistry",
    functionName: "verifyCertificate",
    args: [checkedId, fileHash],
    query: { enabled: checkedId !== undefined && fileHash !== undefined },
    watch: true,
  });

  const hasRecord = certificate !== undefined && certificate.issuedAt > 0n;

  async function chooseFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    setFileHash(undefined);
    setFileName(file?.name ?? "");
    setError("");
    if (!file) return;
    setHashing(true);
    try {
      setFileHash(await sha256File(file));
    } catch {
      setError("Не удалось вычислить хеш файла. Попробуйте выбрать его снова.");
    } finally {
      setHashing(false);
    }
  }

  function lookup(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const id = parseCertificateId(idInput);
    if (id === undefined) {
      setCheckedId(undefined);
      setError("Введите положительный числовой ID сертификата.");
      return;
    }
    setCheckedId(id);
  }

  return (
    <main className="min-h-screen bg-base-200 px-4 pb-20 pt-10 text-base-content md:pt-16">
      <div className="mx-auto max-w-6xl">
        <div className="grid items-end gap-10 md:grid-cols-[1.2fr_0.8fr]">
          <div>
            <p className="text-sm font-bold uppercase tracking-[0.25em] text-primary">Certificate Registry / 01</p>
            <h1 className="mt-5 max-w-3xl text-4xl font-bold leading-tight md:text-6xl">
              Проверьте сертификат по записи в блокчейне
            </h1>
            <p className="mt-6 max-w-2xl text-lg opacity-75">
              Введите ID и выберите полученный файл. Приложение вычислит SHA-256 в браузере и сравнит его с записью
              издателя.
            </p>
            <p className="mt-3 text-sm opacity-65">Файл не отправляется на сервер и не сохраняется в блокчейне.</p>
          </div>
          <div className="rounded-box border border-base-300 bg-base-100 p-6 shadow-sm">
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm font-semibold uppercase tracking-widest opacity-65">Сеть проверки</span>
              <span className="badge badge-primary badge-outline">{targetNetwork.name}</span>
            </div>
            <p className="mt-5 text-sm opacity-65">Адрес издателя</p>
            <p className="mt-1 break-all font-mono text-sm">{issuer ?? "Загрузка…"}</p>
            <p className="mt-5 text-xs opacity-60">
              Перед проверкой убедитесь, что этот адрес действительно принадлежит организации, выдавшей документ.
            </p>
          </div>
        </div>

        <div className="mt-12 grid gap-6 lg:grid-cols-[0.85fr_1.15fr]">
          <section
            className="rounded-box border border-base-300 bg-base-100 p-6 shadow-sm md:p-8"
            aria-labelledby="lookup-title"
          >
            <p className="text-xs font-bold uppercase tracking-widest text-primary">Шаг 1</p>
            <h2 id="lookup-title" className="mt-3 text-2xl font-bold">
              Найти и сверить
            </h2>
            <form onSubmit={lookup} className="mt-7 space-y-5">
              <div>
                <label htmlFor="certificate-id" className="mb-2 block text-sm font-semibold">
                  ID сертификата
                </label>
                <input
                  id="certificate-id"
                  className="input input-bordered w-full"
                  inputMode="numeric"
                  placeholder="Например, 1001"
                  value={idInput}
                  onChange={event => setIdInput(event.target.value)}
                />
              </div>
              <div>
                <label htmlFor="certificate-file" className="mb-2 block text-sm font-semibold">
                  Файл сертификата
                </label>
                <input
                  id="certificate-file"
                  className="file-input file-input-bordered w-full"
                  type="file"
                  onChange={chooseFile}
                />
                <p className="mt-2 text-xs opacity-60">
                  Необязательно для просмотра записи; обязательно для проверки файла.
                </p>
              </div>
              {fileName && (
                <p className="break-all text-sm opacity-70">{hashing ? "Вычисляем SHA-256…" : `Выбран: ${fileName}`}</p>
              )}
              <button className="btn btn-primary w-full" disabled={hashing} type="submit">
                Проверить запись
              </button>
              {error && (
                <p role="alert" className="text-sm text-error">
                  {error}
                </p>
              )}
            </form>
            <p className="mt-6 border-t border-base-300 pt-5 text-sm opacity-70">
              Выдаёте сертификаты?{" "}
              <Link className="link link-primary font-semibold" href="/manage">
                Открыть управление →
              </Link>
            </p>
          </section>

          <section
            className="rounded-box border border-base-300 bg-base-100 p-6 shadow-sm md:p-8"
            aria-labelledby="result-title"
          >
            <p className="text-xs font-bold uppercase tracking-widest text-primary">Шаг 2</p>
            <h2 id="result-title" className="mt-3 text-2xl font-bold">
              Результат проверки
            </h2>
            {checkedId === undefined ? (
              <div className="mt-8 rounded-box border border-dashed border-base-300 bg-base-200 p-8 text-center opacity-70">
                Введите ID, чтобы увидеть запись.
              </div>
            ) : loadingCertificate || (fileHash && loadingVerification) ? (
              <div className="mt-8 flex items-center gap-3">
                <span className="loading loading-spinner loading-sm" />
                Читаем данные контракта…
              </div>
            ) : !hasRecord ? (
              <div className="alert alert-warning mt-8">Сертификат с ID {checkedId.toString()} не найден.</div>
            ) : (
              <div className="mt-7 space-y-6">
                <div
                  className={`alert ${certificate.revoked ? "alert-error" : fileHash ? (verified ? "alert-success" : "alert-warning") : "alert-info"}`}
                  role="status"
                >
                  <span className="font-semibold">
                    {certificate.revoked
                      ? "Сертификат отозван"
                      : fileHash
                        ? verified
                          ? "Файл совпадает. Сертификат действует"
                          : "Файл не совпадает с записью"
                        : "Запись найдена. Выберите файл для полной проверки"}
                  </span>
                </div>
                <dl className="grid gap-5 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="opacity-60">ID</dt>
                    <dd className="mt-1 font-semibold">{checkedId.toString()}</dd>
                  </div>
                  <div>
                    <dt className="opacity-60">Дата выдачи</dt>
                    <dd className="mt-1 font-semibold">{formatIssueDate(certificate.issuedAt)}</dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="opacity-60">Адрес получателя</dt>
                    <dd className="mt-1 break-all font-mono">{certificate.recipient}</dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="opacity-60">SHA-256 в реестре</dt>
                    <dd className="mt-1 break-all font-mono">{certificate.fileHash}</dd>
                  </div>
                  {fileHash && (
                    <div className="sm:col-span-2">
                      <dt className="opacity-60">SHA-256 выбранного файла</dt>
                      <dd className="mt-1 break-all font-mono">{fileHash}</dd>
                    </div>
                  )}
                </dl>
                <p className="border-t border-base-300 pt-5 text-xs opacity-60">
                  Совпадение хеша подтверждает соответствие файла записи. Оно не удостоверяет личность получателя или
                  полномочия издателя без внешней проверки.
                </p>
              </div>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
