"use client";

import { type ChangeEvent, type SubmitEvent, useState } from "react";
import Link from "next/link";
import { isAddress, zeroAddress } from "viem";
import { useAccount } from "wagmi";
import { useScaffoldReadContract, useScaffoldWriteContract } from "~~/hooks/scaffold-eth";
import { parseCertificateId, sha256File } from "~~/utils/certificate";

export default function ManagePage() {
  const { address } = useAccount();
  const [issueId, setIssueId] = useState("");
  const [recipient, setRecipient] = useState("");
  const [fileName, setFileName] = useState("");
  const [fileHash, setFileHash] = useState<`0x${string}`>();
  const [hashing, setHashing] = useState(false);
  const [revokeId, setRevokeId] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const { data: issuer } = useScaffoldReadContract({ contractName: "CertificateRegistry", functionName: "issuer" });
  const revokeNumber = parseCertificateId(revokeId);
  const { data: recordToRevoke } = useScaffoldReadContract({
    contractName: "CertificateRegistry",
    functionName: "getCertificate",
    args: [revokeNumber],
    query: { enabled: revokeNumber !== undefined },
    watch: true,
  });
  const { writeContractAsync, isPending, isMining } = useScaffoldWriteContract({ contractName: "CertificateRegistry" });
  const isIssuer = Boolean(address && issuer && address.toLowerCase() === issuer.toLowerCase());
  const busy = isPending || isMining || hashing;

  async function chooseFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    setFileName(file?.name ?? "");
    setFileHash(undefined);
    setError("");
    setMessage("");
    if (!file) return;
    setHashing(true);
    try {
      setFileHash(await sha256File(file));
    } catch {
      setError("Не удалось прочитать файл для вычисления SHA-256.");
    } finally {
      setHashing(false);
    }
  }

  async function issue(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    const id = parseCertificateId(issueId);
    if (!isIssuer) return setError("Подключите кошелёк издателя.");
    if (id === undefined) return setError("ID должен быть положительным целым числом.");
    if (!isAddress(recipient) || recipient.toLowerCase() === zeroAddress)
      return setError("Укажите корректный адрес получателя.");
    if (!fileHash || fileHash === `0x${"0".repeat(64)}`) return setError("Выберите файл сертификата.");
    try {
      await writeContractAsync({ functionName: "issueCertificate", args: [id, recipient as `0x${string}`, fileHash] });
      setMessage(`Сертификат № ${id.toString()} зарегистрирован. Передайте получателю ID и исходный файл.`);
      setRevokeId(id.toString());
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Не удалось выдать сертификат.");
    }
  }

  async function revoke(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    if (!isIssuer) return setError("Подключите кошелёк издателя.");
    if (revokeNumber === undefined) return setError("Введите корректный ID сертификата.");
    try {
      await writeContractAsync({ functionName: "revokeCertificate", args: [revokeNumber] });
      setMessage(`Сертификат № ${revokeNumber.toString()} отозван. Проверка покажет новый статус.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Не удалось отозвать сертификат.");
    }
  }

  return (
    <main className="min-h-screen bg-base-200 px-4 pb-20 pt-10 md:pt-16">
      <div className="mx-auto max-w-6xl">
        <div className="max-w-3xl">
          <p className="text-sm font-bold uppercase tracking-[0.25em] text-primary">Certificate Registry / 02</p>
          <h1 className="mt-5 text-4xl font-bold leading-tight md:text-6xl">Управление сертификатами</h1>
          <p className="mt-6 text-lg opacity-75">
            Выдавайте сертификаты и отзывайте ошибочные записи. Каждое действие требует подтверждения транзакции в
            MetaMask.
          </p>
          <Link href="/" className="link link-primary mt-3 inline-block">
            ← Перейти к проверке
          </Link>
        </div>

        <div className="alert alert-info mt-10 text-sm">
          <span>
            {!address
              ? "Подключите MetaMask в верхнем меню."
              : isIssuer
                ? "Кошелёк издателя подключён. Запись доступна."
                : "Подключён другой кошелёк. Выдавать и отзывать записи может только издатель."}
          </span>
        </div>
        <p className="mt-3 break-all text-xs opacity-65">Адрес издателя: {issuer ?? "загрузка…"}</p>

        <div className="mt-8 grid gap-6 lg:grid-cols-2">
          <section
            className="rounded-box border border-base-300 bg-base-100 p-6 shadow-sm md:p-8"
            aria-labelledby="issue-title"
          >
            <p className="text-xs font-bold uppercase tracking-widest text-primary">Запись 01</p>
            <h2 id="issue-title" className="mt-3 text-2xl font-bold">
              Выдать сертификат
            </h2>
            <p className="mt-2 text-sm opacity-70">Файл остаётся у вас. В контракт попадёт только его хеш SHA-256.</p>
            <form className="mt-6 space-y-5" onSubmit={issue}>
              <div>
                <label className="mb-2 block text-sm font-semibold" htmlFor="issue-id">
                  Уникальный ID
                </label>
                <input
                  id="issue-id"
                  className="input input-bordered w-full"
                  inputMode="numeric"
                  value={issueId}
                  placeholder="Например, 1001"
                  onChange={event => setIssueId(event.target.value)}
                />
              </div>
              <div>
                <label className="mb-2 block text-sm font-semibold" htmlFor="recipient">
                  Адрес получателя
                </label>
                <input
                  id="recipient"
                  className="input input-bordered w-full"
                  value={recipient}
                  placeholder="0x…"
                  onChange={event => setRecipient(event.target.value.trim())}
                />
              </div>
              <div>
                <label className="mb-2 block text-sm font-semibold" htmlFor="issue-file">
                  Файл сертификата
                </label>
                <input
                  id="issue-file"
                  className="file-input file-input-bordered w-full"
                  type="file"
                  onChange={chooseFile}
                />
              </div>
              {fileName && (
                <p className="break-all text-xs opacity-65">{hashing ? "Вычисляем SHA-256…" : `Файл: ${fileName}`}</p>
              )}
              {fileHash && <p className="break-all font-mono text-xs opacity-65">SHA-256: {fileHash}</p>}
              <button type="submit" className="btn btn-primary w-full" disabled={!isIssuer || busy}>
                {isPending ? "Подтвердите в MetaMask…" : isMining ? "Ожидание блока…" : "Зарегистрировать"}
              </button>
            </form>
          </section>

          <section
            className="rounded-box border border-base-300 bg-base-100 p-6 shadow-sm md:p-8"
            aria-labelledby="revoke-title"
          >
            <p className="text-xs font-bold uppercase tracking-widest text-primary">Запись 02</p>
            <h2 id="revoke-title" className="mt-3 text-2xl font-bold">
              Отозвать сертификат
            </h2>
            <p className="mt-2 text-sm opacity-70">
              Отзыв окончательный. ID нельзя выдать повторно; сохранится история исходной записи.
            </p>
            <form className="mt-6 space-y-5" onSubmit={revoke}>
              <div>
                <label className="mb-2 block text-sm font-semibold" htmlFor="revoke-id">
                  ID сертификата
                </label>
                <input
                  id="revoke-id"
                  className="input input-bordered w-full"
                  inputMode="numeric"
                  value={revokeId}
                  placeholder="Например, 1001"
                  onChange={event => setRevokeId(event.target.value)}
                />
              </div>
              {revokeNumber !== undefined && recordToRevoke && (
                <div
                  className={`alert text-sm ${recordToRevoke.issuedAt === 0n ? "alert-warning" : recordToRevoke.revoked ? "alert-error" : "alert-success"}`}
                >
                  {recordToRevoke.issuedAt === 0n
                    ? "Запись не найдена"
                    : recordToRevoke.revoked
                      ? "Уже отозван"
                      : "Действующий сертификат найден"}
                </div>
              )}
              <button
                type="submit"
                className="btn btn-error btn-outline w-full"
                disabled={
                  !isIssuer ||
                  busy ||
                  revokeNumber === undefined ||
                  !recordToRevoke ||
                  recordToRevoke.issuedAt === 0n ||
                  recordToRevoke.revoked
                }
              >
                {isPending ? "Подтвердите в MetaMask…" : isMining ? "Ожидание блока…" : "Отозвать"}
              </button>
            </form>
            <div className="mt-8 border-t border-base-300 pt-5 text-xs opacity-60">
              Состояние записи изменится только после включения транзакции в блок.
            </div>
          </section>
        </div>

        {(message || error) && (
          <div className={`alert mt-6 ${error ? "alert-error" : "alert-success"}`} role={error ? "alert" : "status"}>
            {error || message}
          </div>
        )}
      </div>
    </main>
  );
}
