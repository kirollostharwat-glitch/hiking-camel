"use client";

import { useState } from "react";
import {
  CheckCircle2,
  Loader2,
  Mail,
  Plus,
  Shield,
  Trash2,
  User,
  UserCheck,
  UserX,
  X,
} from "lucide-react";
import { ConfirmDialog, Modal } from "@/components/ui/modal";
import { useI18n } from "@/components/providers/language-provider";
import { useToast } from "@/components/providers/toast-provider";
import { ApiClientError, apiFetch } from "@/lib/client-api";
import type { AdminUser, AdminRole } from "@/lib/types";

const ROLE_LABELS: Record<AdminRole, { en: string; ar: string; icon: React.ReactNode; color: string }> = {
  owner: { en: "Owner", ar: "المالك", icon: <Shield className="w-4 h-4" />, color: "bg-amber-100 text-amber-800" },
  manager: { en: "Manager", ar: "مدير", icon: <UserCheck className="w-4 h-4" />, color: "bg-emerald-100 text-emerald-800" },
  orders_only: { en: "Orders Only", ar: "الطلبات فقط", icon: <Mail className="w-4 h-4" />, color: "bg-sky-100 text-sky-800" },
};

const ROLE_DESCRIPTIONS: Record<AdminRole, { en: string; ar: string }> = {
  owner: {
    en: "Full access: settings, team, backups, restore, orders, products",
    ar: "وصول كامل: الإعدادات، الفريق، النسخ الاحتياطي، الاستعادة، الطلبات، المنتجات",
  },
  manager: {
    en: "Manage orders, verify InstaPay, apply discounts, edit products, manage pre-orders",
    ar: "إدارة الطلبات، التحقق من إنستاباي، تطبيق الخصومات، تعديل المنتجات، إدارة الطلبات المسبقة",
  },
  orders_only: {
    en: "View and update order/pre-order statuses only",
    ar: "عرض وتحديث حالة الطلبات والطلبات المسبقة فقط",
  },
};

export function TeamManager({ initialUsers }: { initialUsers: AdminUser[] }) {
  const { t, te, language } = useI18n();
  const { toast } = useToast();
  const [users, setUsers] = useState(initialUsers);
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({
    email: "",
    name: "",
    password: "",
    confirmPassword: "",
    role: "orders_only" as AdminRole,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [creating, setCreating] = useState(false);
  const [revoking, setRevoking] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminUser | null>(null);
  const [deleting, setDeleting] = useState(false);

  const roleOptions: { value: AdminRole; label: string }[] = [
    { value: "manager", label: t("admin.roleManager") },
    { value: "orders_only", label: t("admin.roleOrdersOnly") },
  ];

  const submitCreate = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (creating) return;

    const next: Record<string, string> = {};
    if (!form.email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim()))
      next.email = "validation.email";
    if (form.name.trim().length < 2) next.name = "validation.required";
    if (form.password.length < 8) next.password = "validation.password";
    if (form.password !== form.confirmPassword) next.confirmPassword = "validation.password";

    setErrors(next);
    if (Object.keys(next).length) return;

    setCreating(true);
    try {
      await apiFetch<{ ok: true; user: AdminUser }>("/api/admin/team", {
        method: "POST",
        body: JSON.stringify({
          email: form.email.trim().toLowerCase(),
          name: form.name.trim(),
          password: form.password,
          role: form.role,
          confirmPassword: form.confirmPassword,
        }),
      });
      toast(t("admin.teamMemberCreated"), "success");
      setCreateOpen(false);
      setForm({ email: "", name: "", password: "", confirmPassword: "", role: "orders_only" });
      // Refresh list
      const res = await fetch("/api/admin/team", { credentials: "same-origin" });
      if (res.ok) {
        const data = await res.json() as { users: Array<{ id: string; email: string; name: string; role: AdminRole; active: boolean; sessionVersion: number; createdBy: string; createdAt: string; updatedAt: string }> };
        setUsers(data.users);
      }
    } catch (caught) {
      if (caught instanceof ApiClientError) {
        if (caught.fields) setErrors(caught.fields);
        toast(te(caught.code), "error");
      } else {
        toast(t("errors.generic"), "error");
      }
    } finally {
      setCreating(false);
    }
  };

  const handleRevoke = async (user: AdminUser) => {
    setRevoking(user.id);
    try {
      await apiFetch<{ ok: true; user: AdminUser }>(`/api/admin/team/${user.id}`, {
        method: "POST",
      });
      toast(t("admin.sessionsRevoked"), "success");
      setUsers((current) =>
        current.map((u) => (u.id === user.id ? { ...u, sessionVersion: u.sessionVersion + 1 } : u)),
      );
    } catch (caught) {
      toast(caught instanceof ApiClientError ? te(caught.code) : t("errors.generic"), "error");
    } finally {
      setRevoking(null);
    }
  };

  const handleDelete = async (user: AdminUser) => {
    if (deleting) return;
    setDeleting(true);
    try {
      await apiFetch<{ ok: true }>(`/api/admin/team/${user.id}`, { method: "DELETE" });
      toast(t("admin.teamMemberDeleted"), "success");
      setUsers((current) => current.filter((u) => u.id !== user.id));
      setDeleteTarget(null);
    } catch (caught) {
      toast(caught instanceof ApiClientError ? te(caught.code) : t("errors.generic"), "error");
    } finally {
      setDeleting(false);
    }
  };

  const set = (key: keyof typeof form) => (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setForm((current) => ({ ...current, [key]: event.target.value }));
    setErrors((current) => {
      if (!current[key]) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
  };

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Hiking Camel · {t("admin.badge")}</p>
          <h1 className="mt-1 font-display text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
            {t("admin.teamTitle")}
          </h1>
          <p className="mt-1 max-w-xl text-[12.5px] leading-relaxed text-muted">
            {t("admin.teamSub")}
          </p>
        </div>
        <button type="button" onClick={() => setCreateOpen(true)} className="btn-primary min-h-10 px-4 text-[12px]">
          <Plus size={15} aria-hidden />
          {t("admin.addTeamMember")}
        </button>
      </header>

      {users.length === 0 ? (
        <div className="card p-8 text-center">
          <User size={32} className="mx-auto text-muted/30" aria-hidden />
          <p className="mt-3 text-[13px] text-muted">{t("admin.noTeamMembers")}</p>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {users.map((user) => {
            const roleInfo = ROLE_LABELS[user.role];
            const roleDesc = ROLE_DESCRIPTIONS[user.role];
            return (
              <article key={user.id} className={`card overflow-hidden transition ${!user.active ? "opacity-50" : ""}`}>
                <div className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-camel/10 text-camel">
                        {roleInfo.icon}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-ink">{user.name}</p>
                        <p className="truncate text-[11px] text-muted" dir="ltr">{user.email}</p>
                      </div>
                    </div>
                    <span className={`shrink-0 rounded-full px-2 py-0.5 text-[9px] font-bold ${roleInfo.color}`}>
                      {language === "ar" ? roleInfo.ar : roleInfo.en}
                    </span>
                  </div>

                  <p className="mt-3 text-[10.5px] leading-relaxed text-muted/80">
                    {language === "ar" ? roleDesc.ar : roleDesc.en}
                  </p>

                  <div className="mt-3 flex items-center gap-1.5 text-[10px] text-muted">
                    <span className="flex items-center gap-1">
                      <User size={10} aria-hidden />
                      {user.sessionVersion} {t("admin.sessionVersion")}
                    </span>
                    <span className="flex items-center gap-1">
                      <CheckCircle2 size={10} className={user.active ? "text-emerald-600" : "text-stone-400"} aria-hidden />
                      {user.active ? t("common.active") : t("common.inactive")}
                    </span>
                  </div>
                </div>

                <div className="border-t border-olive/10 px-4 py-3 flex items-center gap-2">
                  {user.role !== "owner" && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleRevoke(user)}
                        disabled={revoking === user.id}
                        className="flex-1 btn-secondary min-h-9 text-[10.5px] justify-center gap-1.5"
                      >
                        {revoking === user.id ? (
                          <>
                            <Loader2 size={12} className="animate-spin" aria-hidden />
                            {t("common.saving")}
                          </>
                        ) : (
                          <>
                            <UserX size={12} aria-hidden />
                            {t("admin.revokeSessions")}
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(user)}
                        disabled={deleting}
                        className="h-9 w-9 rounded-lg border border-red-200 text-red-700 transition hover:bg-red-50 disabled:opacity-40"
                        aria-label={t("admin.deleteTeamMember")}
                      >
                        <Trash2 size={13} aria-hidden />
                      </button>
                    </>
                  )}
                  {user.role === "owner" && (
                    <span className="flex items-center gap-1.5 text-[10px] font-semibold text-amber-700">
                      <Shield size={12} aria-hidden />
                      {t("admin.ownerImmutable")}
                    </span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      <Modal
        open={createOpen}
        onClose={creating ? () => undefined : () => setCreateOpen(false)}
        title={t("admin.addTeamMember")}
        size="lg"
        footer={
          <>
            <button type="button" className="btn-secondary" onClick={() => setCreateOpen(false)} disabled={creating}>
              {t("common.cancel")}
            </button>
            <button type="submit" form="team-create-form" className="btn-primary min-h-10" disabled={creating}>
              {creating ? (
                <>
                  <Loader2 size={15} className="animate-spin" aria-hidden />
                  {t("common.saving")}
                </>
              ) : (
                <>
                  <Plus size={15} aria-hidden />
                  {t("admin.createTeamMember")}
                </>
              )}
            </button>
          </>
        }
      >
        <form id="team-create-form" onSubmit={submitCreate} noValidate className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="team-email" className="field-label">
                {t("auth.email")}
              </label>
              <input
                id="team-email"
                type="email"
                value={form.email}
                onChange={set("email")}
                maxLength={254}
                className="field-input"
                dir="ltr"
                aria-invalid={Boolean(errors.email)}
              />
              {errors.email && <p className="field-error">{te(errors.email)}</p>}
            </div>
            <div>
              <label htmlFor="team-name" className="field-label">
                {t("auth.name")}
              </label>
              <input
                id="team-name"
                value={form.name}
                onChange={set("name")}
                maxLength={80}
                className="field-input"
                aria-invalid={Boolean(errors.name)}
              />
              {errors.name && <p className="field-error">{te(errors.name)}</p>}
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="team-password" className="field-label">
                {t("auth.password")}
              </label>
              <input
                id="team-password"
                type="password"
                value={form.password}
                onChange={set("password")}
                maxLength={72}
                className="field-input"
                dir="ltr"
                aria-invalid={Boolean(errors.password)}
              />
              {errors.password && <p className="field-error">{te(errors.password)}</p>}
            </div>
            <div>
              <label htmlFor="team-confirmPassword" className="field-label">
                {t("admin.confirmPassword")}
              </label>
              <input
                id="team-confirmPassword"
                type="password"
                value={form.confirmPassword}
                onChange={set("confirmPassword")}
                maxLength={72}
                className="field-input"
                dir="ltr"
                aria-invalid={Boolean(errors.confirmPassword)}
              />
              {errors.confirmPassword && <p className="field-error">{te(errors.confirmPassword)}</p>}
            </div>
          </div>
          <div>
            <label htmlFor="team-role" className="field-label">
              {t("admin.role")}
            </label>
            <select
              id="team-role"
              value={form.role}
              onChange={set("role")}
              className="field-input"
            >
              {roleOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
          <p className="text-[10px] leading-relaxed text-muted/70">
            {t("admin.teamMemberNote")}
          </p>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => {
          if (!deleting) setDeleteTarget(null);
        }}
        onConfirm={() => deleteTarget && handleDelete(deleteTarget)}
        title={t("admin.deleteTeamMemberTitle")}
        description={
          deleteTarget
            ? t("admin.deleteTeamMemberBody", { name: deleteTarget.name, email: deleteTarget.email })
            : undefined
        }
        confirmLabel={deleting ? t("common.saving") : t("admin.deleteTeamMemberConfirm")}
        cancelLabel={t("common.cancel")}
        busy={deleting}
        tone="danger"
      >
        <p className="rounded-xl bg-red-50 px-3 py-2 text-[11.5px] leading-relaxed text-red-800">
          {t("admin.deleteTeamMemberWarning")}
        </p>
      </ConfirmDialog>
    </div>
  );
}