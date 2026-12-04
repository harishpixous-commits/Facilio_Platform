import { HttpClient, HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import {
  DemoAccount,
  DemoProduct,
  DemoRequest,
  DemoRequestInput,
  PaymentSettings,
  ProductOrder
} from './demo.store';

const API_BASE = 'http://127.0.0.1:5143/api/v1';
const TOKEN_KEY = 'facilio.api.token';

interface ApiDemoRequest {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  company: string;
  source: string;
  interest: string;
  note: string;
  status: DemoRequest['status'];
  createdAt: string;
  scheduledAt?: string;
  accountEmail?: string;
  accessExpiresAt?: string;
  accessUsedAt?: string;
}

interface ApiAccount {
  email: string;
  name: string;
  role: string;
  password: string;
  product: string;
  summary?: string;
}

interface ApiOrder {
  id: string;
  itemId: string;
  itemName: string;
  unit: string;
  seats: number;
  unitPrice: number;
  total: number;
  contactName: string;
  email: string;
  company: string;
  paymentProvider: PaymentSettings['provider'];
  paymentRef?: string;
  status: ProductOrder['status'];
  createdAt: string;
  paidAt?: string;
}

interface ApiSettings {
  provider: PaymentSettings['provider'];
  keyId: string;
  paymentLink: string;
  currency: PaymentSettings['currency'];
  demoMinutes: number;
  businessName: string;
  supportEmail: string;
  notes: string;
  prices: Record<string, number>;
}

export interface RazorpayIntent {
  razorpayOrderId: string;
  keyId: string;
  amount: number;
  currency: string;
}

function camelKey(key: string): string {
  return /^[A-Z]+$/.test(key) ? key.toLowerCase() : key.charAt(0).toLowerCase() + key.slice(1);
}

function camelize<T>(value: unknown): T {
  if (Array.isArray(value)) return value.map(item => camelize(item)) as T;
  if (value && typeof value === 'object') {
    const source = value as Record<string, unknown>;
    const result: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(source)) {
      result[camelKey(key)] = camelize(item);
    }
    return result as T;
  }
  return value as T;
}

@Injectable({ providedIn: 'root' })
export class DemoApiService {
  private readonly http = inject(HttpClient);

  get token(): string | null {
    try {
      return localStorage.getItem(TOKEN_KEY);
    } catch {
      return null;
    }
  }

  setToken(token: string | null) {
    try {
      if (token) localStorage.setItem(TOKEN_KEY, token);
      else localStorage.removeItem(TOKEN_KEY);
    } catch {
      /* private mode */
    }
  }

  async login(email: string, password: string): Promise<void> {
    const response = await this.request<{ accessToken: string }>('POST', '/auth/login', { email, password });
    if (!response?.accessToken) throw new Error('The API did not return an access token.');
    this.setToken(response.accessToken);
  }

  async config(): Promise<PaymentSettings> {
    const settings = await this.request<ApiSettings>('GET', '/demo/config');
    return this.toSettings(settings);
  }

  async createRequest(input: DemoRequestInput): Promise<DemoRequest> {
    const request = await this.request<ApiDemoRequest>('POST', '/demo/requests', input);
    return this.toRequest(request);
  }

  async redeem(code: string): Promise<{ request: DemoRequest; account: DemoAccount }> {
    const response = await this.request<{ request: ApiDemoRequest; account: ApiAccount }>(
      'POST',
      '/demo/access/redeem',
      { code }
    );
    return { request: this.toRequest(response.request), account: this.toAccount(response.account) };
  }

  async consume(id: string): Promise<void> {
    await this.request<unknown>('POST', `/demo/access/${id}/consume`);
  }

  async createOrder(
    item: Pick<DemoProduct, 'id' | 'name' | 'unit' | 'price'>,
    seats: number,
    name: string,
    email: string,
    company: string
  ): Promise<ProductOrder> {
    const order = await this.request<ApiOrder>('POST', '/demo/orders', {
      itemId: item.id,
      itemName: item.name,
      unit: item.unit,
      seats,
      unitPrice: item.price,
      name,
      email,
      company
    });
    return this.toOrder(order);
  }

  async testPay(id: string): Promise<ProductOrder> {
    return this.toOrder(await this.request<ApiOrder>('POST', `/demo/orders/${id}/test-pay`));
  }

  async razorpayIntent(id: string): Promise<RazorpayIntent> {
    return this.request<RazorpayIntent>('POST', `/demo/orders/${id}/razorpay`);
  }

  async verifyRazorpay(
    id: string,
    payment: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }
  ): Promise<ProductOrder> {
    return this.toOrder(await this.request<ApiOrder>('POST', `/demo/orders/${id}/verify`, payment));
  }

  async getOrder(id: string): Promise<ProductOrder> {
    return this.toOrder(await this.request<ApiOrder>('GET', `/demo/orders/${encodeURIComponent(id)}`));
  }

  async requests(): Promise<DemoRequest[]> {
    const rows = await this.request<ApiDemoRequest[]>('GET', '/demo/requests');
    return rows.map(row => this.toRequest(row));
  }

  async schedule(id: string, scheduledAt: string, accountEmail: string): Promise<{ request: DemoRequest; code: string }> {
    const response = await this.request<{ request: ApiDemoRequest; code: string }>(
      'POST',
      `/demo/requests/${id}/schedule`,
      { scheduledAt, accountEmail }
    );
    return { request: this.toRequest(response.request), code: response.code };
  }

  async reissue(id: string): Promise<{ request: DemoRequest; code: string }> {
    const response = await this.request<{ request: ApiDemoRequest; code: string }>(
      'POST',
      `/demo/requests/${id}/reissue`
    );
    return { request: this.toRequest(response.request), code: response.code };
  }

  async setRequestStatus(id: string, status: DemoRequest['status']): Promise<void> {
    await this.request<unknown>('POST', `/demo/requests/${id}/status`, { status });
  }

  async orders(): Promise<ProductOrder[]> {
    const rows = await this.request<ApiOrder[]>('GET', '/demo/orders');
    return rows.map(row => this.toOrder(row));
  }

  async setOrderStatus(id: string, status: ProductOrder['status']): Promise<ProductOrder> {
    return this.toOrder(await this.request<ApiOrder>('POST', `/demo/orders/${id}/status`, { status }));
  }

  async settings(): Promise<PaymentSettings> {
    return this.toSettings(await this.request<ApiSettings>('GET', '/demo/settings'));
  }

  async saveSettings(settings: PaymentSettings): Promise<PaymentSettings> {
    return this.toSettings(
      await this.request<ApiSettings>('PUT', '/demo/settings', {
        provider: settings.provider,
        keyId: settings.keyId,
        keySecret: settings.keySecret,
        paymentLink: settings.paymentLink,
        currency: settings.currency,
        demoMinutes: settings.demoMinutes,
        businessName: settings.businessName,
        supportEmail: settings.supportEmail,
        notes: settings.notes,
        prices: settings.prices
      })
    );
  }

  private async request<T>(method: string, path: string, body?: unknown): Promise<T> {
    let headers = new HttpHeaders({ Accept: 'application/json' });
    if (this.token) headers = headers.set('Authorization', `Bearer ${this.token}`);
    try {
      const response = await firstValueFrom(
        this.http.request<unknown>(method, `${API_BASE}${path}`, { body, headers })
      );
      return camelize<T>(response);
    } catch (error) {
      if (error instanceof HttpErrorResponse) {
        const payload = error.error as { message?: string; title?: string } | null;
        const message =
          payload?.message ||
          payload?.title ||
          (error.status === 0
            ? 'The Facilio API is not reachable. Start it on http://127.0.0.1:5143.'
            : `The API returned ${error.status}.`);
        throw new Error(message);
      }
      throw error;
    }
  }

  private toSettings(settings: ApiSettings): PaymentSettings {
    return {
      provider: settings.provider ?? 'test',
      keyId: settings.keyId ?? '',
      keySecret: '',
      paymentLink: settings.paymentLink ?? '',
      currency: settings.currency ?? 'INR',
      demoMinutes: settings.demoMinutes ?? 20,
      businessName: settings.businessName ?? 'Facilio',
      supportEmail: settings.supportEmail ?? '',
      notes: settings.notes ?? '',
      prices: settings.prices ?? {}
    };
  }

  private toRequest(request: ApiDemoRequest): DemoRequest {
    return {
      id: request.id,
      firstName: request.firstName,
      lastName: request.lastName,
      email: request.email,
      phone: request.phone,
      company: request.company,
      source: request.source,
      interest: request.interest,
      note: request.note,
      status: request.status,
      createdAt: request.createdAt,
      scheduledAt: request.scheduledAt,
      accountEmail: request.accountEmail,
      accessExpiresAt: request.accessExpiresAt,
      accessUsedAt: request.accessUsedAt
    };
  }

  private toAccount(account: ApiAccount): DemoAccount {
    return {
      id: account.email,
      name: account.name,
      email: account.email,
      password: account.password,
      role: account.role,
      product: account.product,
      summary: account.summary ?? ''
    };
  }

  private toOrder(order: ApiOrder): ProductOrder {
    return {
      id: order.id,
      itemId: order.itemId,
      itemName: order.itemName,
      unit: order.unit,
      plan: 'monthly',
      seats: order.seats,
      total: order.total,
      name: order.contactName,
      email: order.email,
      company: order.company,
      paymentProvider: order.paymentProvider,
      paymentRef: order.paymentRef,
      status: order.status,
      createdAt: order.createdAt,
      paidAt: order.paidAt
    };
  }
}
