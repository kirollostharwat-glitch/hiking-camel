import type { ApiErrorPayload } from "./types";

export class ApiClientError extends Error {
  status: number;
  code: string;
  fields?: Record<string, string>;

  constructor(status: number, code: string, fields?: Record<string, string>) {
    super(code);
    this.name = "ApiClientError";
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

export async function apiFetch<T>(
  input: string,
  init: RequestInit = {},
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(input, {
      ...init,
      headers: {
        ...(init.body && !(init.body instanceof FormData)
          ? { "Content-Type": "application/json" }
          : {}),
        ...(init.headers ?? {}),
      },
      credentials: "same-origin",
    });
  } catch {
    throw new ApiClientError(0, "errors.network");
  }

  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const body = (payload ?? {}) as ApiErrorPayload;
    throw new ApiClientError(
      response.status,
      body.error || "errors.generic",
      body.fields,
    );
  }

  return payload as T;
}

export function errorFields(error: unknown): Record<string, string> {
  if (error instanceof ApiClientError && error.fields) return error.fields;
  return {};
}

export function errorCode(error: unknown): string {
  if (error instanceof ApiClientError) return error.code;
  return "errors.generic";
}

export type UploadResult = { ok: true; url: string };

/**
 * Uploads with progress reporting (fetch does not expose upload progress).
 */
export function uploadWithProgress<T>(
  url: string,
  form: FormData,
  onProgress?: (percent: number) => void,
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", url, true);
    xhr.withCredentials = true;
    xhr.responseType = "text";

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) {
        onProgress(Math.min(100, Math.round((event.loaded / event.total) * 100)));
      }
    };

    xhr.onerror = () => reject(new ApiClientError(0, "errors.network"));
    xhr.ontimeout = () => reject(new ApiClientError(0, "errors.network"));

    xhr.onload = () => {
      let payload: unknown = null;
      try {
        payload = JSON.parse(xhr.responseText);
      } catch {
        payload = null;
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(payload as T);
        return;
      }
      const body = (payload ?? {}) as ApiErrorPayload;
      reject(
        new ApiClientError(
          xhr.status,
          body.error || "errors.generic",
          body.fields,
        ),
      );
    };

    onProgress?.(0);
    xhr.send(form);
  });
}
