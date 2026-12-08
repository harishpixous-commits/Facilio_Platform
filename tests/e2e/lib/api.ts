// A thin client over the real REST API. It deliberately mirrors what the Angular
// clients do (Bearer token, PascalCase JSON) so a test failure points at the product.

import { ACCOUNTS, API_BASE, type Role } from "./env";

export interface CallResult<T = any> {
  status: number;
  ok: boolean;
  body: T;
  text: string;
}

export interface Profile {
  Id: string;
  OrgId: string;
  Email: string;
  FullName: string;
  Roles: string[];
  Permissions: string[];
  BuildingIds: string[];
}

export interface Session {
  status: number;
  body: any;
  accessToken: string;
  refreshToken: string;
  profile: Profile;
}

export async function call(
  method: string,
  path: string,
  options: { token?: string; query?: Record<string, unknown>; body?: unknown } = {},
): Promise<CallResult> {
  let url = path.startsWith("http") ? path : `${API_BASE}${path}`;
  if (options.query) {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(options.query)) {
      if (v === undefined || v === null || v === "") continue;
      qs.append(k, String(v));
    }
    const s = qs.toString();
    if (s) url += (url.includes("?") ? "&" : "?") + s;
  }

  const headers: Record<string, string> = {};
  if (options.token) headers.authorization = `Bearer ${options.token}`;
  if (options.body !== undefined) headers["content-type"] = "application/json";

  const res = await fetch(url, {
    method,
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  const text = await res.text();
  let body: any = null;
  if (text) {
    try { body = JSON.parse(text); } catch { body = text; }
  }
  return { status: res.status, ok: res.ok, body, text };
}

export async function signIn(email: string, password: string, rememberMe = false): Promise<Session> {
  const res = await call("POST", "/auth/login", { body: { Email: email, Password: password, RememberMe: rememberMe } });
  const body = res.body ?? {};
  return {
    status: res.status,
    body,
    accessToken: body.AccessToken ?? "",
    refreshToken: body.RefreshToken ?? "",
    profile: body.Profile,
  };
}

/** A signed-in client. `expectOk` fails the test with the server's own message. */
export class Api {
  private constructor(readonly token: string, readonly profile: Profile) {}

  static async as(role: Role): Promise<Api> {
    const account = ACCOUNTS[role];
    const session = await signIn(account.email, account.password);
    if (!session.accessToken || !session.profile) {
      throw new Error(`Could not sign in as ${role} (${account.email}): ${session.status} ${JSON.stringify(session.body)}`);
    }
    return new Api(session.accessToken, session.profile);
  }

  get<T = any>(path: string, query?: Record<string, unknown>) {
    return call("GET", path, { token: this.token, query }) as Promise<CallResult<T>>;
  }
  post<T = any>(path: string, body?: unknown) {
    return call("POST", path, { token: this.token, body }) as Promise<CallResult<T>>;
  }
  put<T = any>(path: string, body?: unknown) {
    return call("PUT", path, { token: this.token, body }) as Promise<CallResult<T>>;
  }
  del<T = any>(path: string) {
    return call("DELETE", path, { token: this.token }) as Promise<CallResult<T>>;
  }

  async expectOk<T = any>(method: "GET" | "POST" | "PUT" | "DELETE", path: string,
    options: { query?: Record<string, unknown>; body?: unknown } = {}): Promise<T> {
    const res = await call(method, path, { token: this.token, ...options });
    if (!res.ok) {
      throw new Error(`${method} ${path} failed: ${res.status} ${res.text.slice(0, 400)}`);
    }
    return res.body as T;
  }

  /** The building most other flows hang off. */
  async firstBuilding(): Promise<{ Id: string; Name: string }> {
    const page = await this.expectOk<any>("GET", "/buildings", { query: { Page: 1, PageSize: 5 } });
    const building = page.Items?.[0];
    if (!building) throw new Error("No buildings in the seed data");
    return building;
  }

  async options(): Promise<any> {
    return this.expectOk<any>("GET", "/work-orders/options");
  }

  async runJob(key: string): Promise<void> {
    return runJob(this, key);
  }
}

/** Paged endpoints answer { Items, Total, Page, PageSize, Pages }. */
export function items<T = any>(page: any): T[] {
  return page?.Items ?? [];
}

/**
 * Ask the runner to run a job now and wait for it to finish. The run endpoint
 * only queues the job (202), so a test that reads the result must wait for it.
 */
export async function runJob(api: Api, key: string, timeoutMs = 90_000): Promise<void> {
  const schedule = async () => {
    const body = await api.expectOk<any>("GET", "/system/jobs");
    return body.Jobs.find((j: any) => j.JobKey === key);
  };

  const before = await schedule();
  if (!before) throw new Error(`No background job named ${key}`);

  const queued = await api.post(`/system/jobs/${key}/run`, {});
  if (![200, 202].includes(queued.status)) {
    throw new Error(`Could not queue ${key}: ${queued.status} ${queued.text.slice(0, 200)}`);
  }

  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const now = await schedule();
    if (now.LastRunAt && now.LastRunAt !== before.LastRunAt) {
      if (now.LastStatus === "failed") throw new Error(`Job ${key} failed: ${now.LastError ?? "see the job runs"}`);
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  throw new Error(`Job ${key} did not finish within ${timeoutMs / 1000}s`);
}
