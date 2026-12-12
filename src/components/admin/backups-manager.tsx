"use client";

import { useState } from "react";
import {
  CheckCircle2,
  Database,
  Download,
  FileSpreadsheet,
  Loader2,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Trash2,
  Upload,
  XCircle,
} from "lucide-react";
import { ConfirmDialog, Modal } from "@/components/ui/modal";
import { useI18n } from "@/components/providers/language-provider";
import { useToast } from "@/components/providers/toast-provider";
import { ApiClientError, apiFetch } from "@/lib/client-api";
import type { BackupSnapshot } from "@/lib/types";

export function BackupsManager({
  snapshots,
  health,
}: {
  snapshots: BackupSnapshot[];
  health: {
    lastVerifiedBackup: string | null;
    lastVerifiedBackupVerified: boolean;
    totalSnapshots: number;
    databaseSizeBytes: number;
  };
}) {
  const { t, te, language } = useI18n();
  const { toast } = useToast();
  const [creating, setCreating] = useState(false);
  const [restoring, setRestoring] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadConfirm, setUploadConfirm] = useState("");
  const [restoreConfirm, setRestoreConfirm] = useState("");
  const [restoreTarget, setRestoreTarget] = useState<BackupSnapshot | null>(null);

  const formatBytes = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
  };

  const formatTimestamp = (ts: string) => {
    // ts format: YYYYMMDD-HHMMSS
    const match = ts.match(/^(\d{4})(\d{2})(\d{2})-(\d{2})(\d{2})(\d{2})$/);
    if (!match) return ts;
    const [, y, m, d, h, min, s] = match;
    return `${y}-${m}-${d} ${h}:${min}:${s}`;
  };

  const handleCreateBackup = async () => {
    setCreating(true);
    try {
      const data = await apiFetch<{ ok: true; backup: BackupSnapshot }>("/api/admin/backups", {
        method: "POST",
      });
      toast(t("admin.backupCreated"), "success");
      // Refresh page to show new backup
      window.location.reload();
    } catch (caught) {
      toast(caught instanceof ApiClientError ? te(caught.code) : t("errors.generic"), "error");
    } finally {
      setCreating(false);
    }
  };

  const handleDownloadDb = (snapshot: BackupSnapshot) => {
    window.open(`/api/admin/backups/${snapshot.id}`, "_blank");
  };

  const handleDownloadExcel = (snapshot: BackupSnapshot) => {
    window.open(`/api/admin/backups/${snapshot.id}?format=excel`, "_blank");
  };

  const handleRestore = async (snapshot: BackupSnapshot) => {
    if (!restoreConfirm || restoreConfirm !== "RESTORE") return;
    setRestoring(snapshot.id);
    try {
      const data = await apiFetch<{ ok: true; backup: BackupSnapshot; message: string }>(
        `/api/admin/backups/${snapshot.id}`,
        {
          method: "POST",
          body: JSON.stringify({ confirm: "RESTORE" }),
        },
      );
      toast(t("admin.backupRestored"), "success");
      // The restore will have replaced the database; reload to reinitialize
      setTimeout(() => window.location.reload(), 1500);
    } catch (caught) {
      toast(caught instanceof ApiClientError ? te(caught.code) : t("errors.generic"), "error");
    } finally {
      setRestoring(null);
      setRestoreConfirm("");
      setRestoreTarget(null);
    }
  };

  const handleDelete = async (snapshot: BackupSnapshot) => {
    if (deleting === snapshot.id) return;
    setDeleting(snapshot.id);
    try {
      await apiFetch<{ ok: true }>(`/api/admin/backups/${snapshot.id}`, { method: "DELETE" });
      toast(t("admin.backupDeleted"), "success");
      // Refresh
      window.location.reload();
    } catch (caught) {
      toast(caught instanceof ApiClientError ? te(caught.code) : t("errors.generic"), "error");
    } finally {
      setDeleting(null);
    }
  };

  const handleUploadRestore = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (uploading || uploadConfirm !== "RESTORE") return;

    const formData = new FormData();
    const fileInput = document.getElementById("backup-upload-file") as HTMLInputElement;
    if (fileInput.files?.[0]) {
      formData.append("file", fileInput.files[0]);
    }
    formData.append("confirm", "RESTORE");

    setUploading(true);
    try {
      const response = await fetch("/api/admin/backups/upload", {
        method: "POST",
        credentials: "same-origin",
        body: formData,
      });
      if (!response.ok) {
        const err = await response.json().catch(() => ({ error: "errors.generic" })) as { error: string };
        throw new ApiClientError(response.status, err.error || "errors.generic");
      }
      toast(t("admin.backupUploadedRestored"), "success");
      setUploadOpen(false);
      setUploadConfirm("");
      setTimeout(() => window.location.reload(), 1500);
    } catch (caught: unknown) {
      const err = caught as { code?: string } | null;
      toast(err?.code ? te(err.code) : t("errors.generic"), "error");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Hiking Camel · {t("admin.badge")}</p>
          <h1 className="mt-1 font-display text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
            {t("admin.backupsTitle")}
          </h1>
          <p className="mt-1 max-w-xl text-[12.5px] leading-relaxed text-muted">
            {t("admin.backupsSub")}
          </p>
        </div>
        <button type="button" onClick={handleCreateBackup} disabled={creating} className="btn-primary min-h-10 px-4 text-[12px]">
          {creating ? (
            <>
              <Loader2 size={15} className="animate-spin" aria-hidden />
              {t("common.saving")}
            </>
          ) : (
            <>
              <RotateCcw size={15} aria-hidden />
              {t("admin.createBackupNow")}
            </>
          )}
        </button>
      </header>

      {/* Health Status */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="card p-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
              <Database size={18} aria-hidden />
            </span>
            <div>
              <p className="text-[11px] font-medium text-muted">{t("admin.dbSize")}</p>
              <p className="font-display text-xl font-bold text-ink">{formatBytes(health.databaseSizeBytes)}</p>
            </div>
          </div>
        </div>
        <div className="card p-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-camel-100 text-camel">
              <ShieldCheck size={18} aria-hidden />
            </span>
            <div>
              <p className="text-[11px] font-medium text-muted">{t("admin.totalSnapshots")}</p>
              <p className="font-display text-xl font-bold text-ink">{health.totalSnapshots}</p>
            </div>
          </div>
        </div>
        <div className="card p-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-100 text-sky-700">
              <CheckCircle2 size={18} aria-hidden />
            </span>
            <div>
              <p className="text-[11px] font-medium text-muted">{t("admin.lastVerified")}</p>
              <p className="font-display text-lg font-bold text-ink">
                {health.lastVerifiedBackup ? formatTimestamp(health.lastVerifiedBackup) : t("common.notAvailable")}
              </p>
            </div>
          </div>
        </div>
        <div className="card p-4">
          <div className="flex items-center gap-2.5">
            <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${
              health.lastVerifiedBackupVerified ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"
            }`}>
              {health.lastVerifiedBackupVerified ? <CheckCircle2 size={18} aria-hidden /> : <XCircle size={18} aria-hidden />}
            </span>
            <div>
              <p className="text-[11px] font-medium text-muted">{t("admin.backupHealth")}</p>
              <p className="font-display text-lg font-bold text-ink">
                {health.lastVerifiedBackupVerified ? t("admin.healthy") : t("admin.needsAttention")}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Snapshots Table */}
      <section className="card overflow-hidden">
        <div className="flex items-center justify-between border-b border-olive/10 px-4 py-3 sm:px-5">
          <h2 className="font-display text-[15px] font-semibold text-ink">{t("admin.savedSnapshots")}</h2>
          <button
            type="button"
            onClick={() => setUploadOpen(true)}
            className="btn-secondary min-h-9 px-3 text-[11px]"
          >
            <Upload size={13} aria-hidden />
            {t("admin.uploadBackup")}
          </button>
        </div>

        {snapshots.length === 0 ? (
          <div className="p-8 text-center">
            <Database size={32} className="mx-auto text-muted/30" aria-hidden />
            <p className="mt-3 text-[13px] text-muted">{t("admin.noSnapshots")}</p>
            <p className="mt-1 text-[11px] text-muted/70">{t("admin.noSnapshotsHint")}</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-start text-[11.5px]">
              <thead>
                <tr className="border-b border-olive/8 bg-sand/30 text-[9.5px] uppercase tracking-wide text-muted">
                  <th className="px-4 py-2.5 text-start font-semibold">{t("common.date")}</th>
                  <th className="px-3 py-2.5 text-start font-semibold">{t("admin.filename")}</th>
                  <th className="px-3 py-2.5 text-start font-semibold">{t("admin.size")}</th>
                  <th className="px-3 py-2.5 text-start font-semibold">{t("admin.rows")}</th>
                  <th className="px-3 py-2.5 text-start font-semibold">{t("admin.integrity")}</th>
                  <th className="px-3 py-2.5 text-start font-semibold">{t("admin.status")}</th>
                  <th className="px-4 py-2.5 text-end font-semibold">{t("common.actions")}</th>
                </tr>
              </thead>
              <tbody>
                {snapshots.map((snap) => (
                  <tr key={snap.id} className="border-b border-olive/8 last:border-0 hover:bg-sand/20">
                    <td className="whitespace-nowrap px-4 py-3 text-muted">{formatTimestamp(snap.filename.replace("hiking-camel-", "").replace(".db", ""))}</td>
                    <td className="px-3 py-3 font-mono text-[10.5px] text-ink/80" dir="ltr">{snap.filename}</td>
                    <td className="whitespace-nowrap px-3 py-3 text-muted">{formatBytes(snap.sizeBytes)}</td>
                    <td className="px-3 py-3 text-ink/70">
                      {snap.productsCount} / {snap.ordersCount} / {snap.usersCount}
                    </td>
                    <td className="px-3 py-3">
                      <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9px] font-bold ${
                        snap.integrityCheck === "ok" ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"
                      }`}>
                        {snap.integrityCheck === "ok" ? <CheckCircle2 size={9} aria-hidden /> : <XCircle size={9} aria-hidden />}
                        {snap.integrityCheck}
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9px] font-bold ${
                        snap.verified ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"
                      }`}>
                        {snap.verified ? <CheckCircle2 size={9} aria-hidden /> : <XCircle size={9} aria-hidden />}
                        {snap.verified ? t("admin.verified") : t("admin.pending")}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-end">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleDownloadDb(snap)}
                          className="h-8 w-8 rounded-lg border border-olive/15 bg-white/60 text-olive transition hover:bg-sand hover:border-camel/30"
                          aria-label={t("admin.downloadDb")}
                          title={t("admin.downloadDb")}
                        >
                          <Download size={13} aria-hidden />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDownloadExcel(snap)}
                          className="h-8 w-8 rounded-lg border border-olive/15 bg-white/60 text-emerald-700 transition hover:bg-sand hover:border-emerald/30"
                          aria-label={t("admin.downloadExcel")}
                          title={t("admin.downloadExcel")}
                        >
                          <FileSpreadsheet size={13} aria-hidden />
                        </button>
                        <button
                          type="button"
                          onClick={() => { setRestoreTarget(snap); setRestoreConfirm(""); }}
                          disabled={restoring === snap.id}
                          className="h-8 w-8 rounded-lg border border-camel/25 bg-white/60 text-camel transition hover:bg-camel/10 disabled:opacity-40"
                          aria-label={t("admin.restore")}
                          title={t("admin.restore")}
                        >
                          <RotateCcw size={13} aria-hidden />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(snap)}
                          disabled={deleting === snap.id}
                          className="h-8 w-8 rounded-lg border border-red-200 bg-white/60 text-red-700 transition hover:bg-red-50 disabled:opacity-40"
                          aria-label={t("common.delete")}
                          title={t("common.delete")}
                        >
                          <Trash2 size={13} aria-hidden />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <p className="text-center text-[10.5px] text-muted/70">{t("admin.backupsNote")}</p>

      {/* Restore Confirm Dialog */}
      <ConfirmDialog
        open={Boolean(restoreTarget)}
        onClose={() => {
          if (!restoring) {
            setRestoreTarget(null);
            setRestoreConfirm("");
          }
        }}
        onConfirm={() => restoreTarget && handleRestore(restoreTarget)}
        title={t("admin.restoreTitle")}
        description={
          restoreTarget
            ? t("admin.restoreBody", { filename: restoreTarget.filename })
            : undefined
        }
        confirmLabel={restoring ? t("common.saving") : t("admin.restoreConfirm")}
        cancelLabel={t("common.cancel")}
        busy={!!restoring}
        tone="danger"
      >
        <div className="space-y-3">
          <p className="rounded-xl bg-red-50 px-3 py-2 text-[11.5px] leading-relaxed text-red-800">
            {t("admin.restoreWarning")}
          </p>
          <p className="rounded-xl bg-amber-50 px-3 py-2 text-[11.5px] leading-relaxed text-amber-800">
            {t("admin.restorePreSnapshotNote")}
          </p>
          <label htmlFor="restore-confirm" className="field-label">
            {t("admin.typeRestoreToConfirm")}
          </label>
          <input
            id="restore-confirm"
            type="text"
            value={restoreConfirm}
            onChange={(e) => setRestoreConfirm(e.target.value)}
            maxLength={7}
            className="field-input font-mono"
            dir="ltr"
            placeholder="RESTORE"
            disabled={!!restoring}
          />
        </div>
      </ConfirmDialog>

      {/* Upload Backup Modal */}
      <Modal
        open={uploadOpen}
        onClose={uploading ? () => undefined : () => { setUploadOpen(false); setUploadConfirm(""); }}
        title={t("admin.uploadBackupTitle")}
        description={t("admin.uploadBackupDesc")}
        size="lg"
        footer={
          <>
            <button type="button" className="btn-secondary" onClick={() => { setUploadOpen(false); setUploadConfirm(""); }} disabled={uploading}>
              {t("common.cancel")}
            </button>
            <button type="submit" form="backup-upload-form" className="btn-danger min-h-10" disabled={uploading || uploadConfirm !== "RESTORE"}>
              {uploading ? (
                <>
                  <Loader2 size={15} className="animate-spin" aria-hidden />
                  {t("common.saving")}
                </>
              ) : (
                <>
                  <Upload size={15} aria-hidden />
                  {t("admin.uploadAndRestore")}
                </>
              )}
            </button>
          </>
        }
      >
        <form id="backup-upload-form" onSubmit={handleUploadRestore} noValidate className="space-y-4">
          <div className="rounded-xl border-2 border-dashed border-olive/20 bg-sand/30 p-6 text-center">
            <Upload size={32} className="mx-auto text-camel/50" aria-hidden />
            <p className="mt-3 text-[12.5px] font-medium text-ink">{t("admin.dropBackupFile")}</p>
            <p className="mt-1 text-[11px] text-muted">{t("admin.dropBackupFileHint")}</p>
            <input
              id="backup-upload-file"
              type="file"
              accept=".db"
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  // Show filename
                }
              }}
              disabled={uploading}
            />
            <button
              type="button"
              onClick={() => document.getElementById("backup-upload-file")?.click()}
              disabled={uploading}
              className="btn-secondary mt-4 min-h-9"
            >
              <Upload size={13} aria-hidden />
              {t("admin.chooseFile")}
            </button>
          </div>
          <label htmlFor="upload-confirm" className="field-label">
            {t("admin.typeRestoreToConfirm")}
          </label>
          <input
            id="upload-confirm"
            type="text"
            value={uploadConfirm}
            onChange={(e) => setUploadConfirm(e.target.value)}
            maxLength={7}
            className="field-input font-mono"
            dir="ltr"
            placeholder="RESTORE"
            disabled={uploading}
          />
          <p className="text-[10px] leading-relaxed text-muted/70">{t("admin.uploadBackupWarning")}</p>
        </form>
      </Modal>
    </div>
  );
}