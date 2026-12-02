import { baseRequestClient } from '#/api/request';

export namespace AuthApi {
  /** 登录接口参数 */
  export interface LoginParams {
    password?: string;
    username?: string;
  }

  /** 登录接口返回值 */
  export interface LoginResult {
    accessToken: string;
    user?: {
      email: string;
      id: number;
      realName: string;
      roleId: number;
      username: string;
    };
  }

  export interface RefreshTokenResult {
    data: string;
    status: number;
  }
}

/**
 * 登录（Easy!Appointments 账号体系）
 */
export async function loginApi(data: AuthApi.LoginParams) {
  const response = await fetch('/ea-api/v1/auth/login', {
    body: JSON.stringify(data ?? {}),
    headers: { 'Content-Type': 'application/json' },
    method: 'POST',
  });

  const result = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(result?.message ?? '登录失败');
  }

  return result as AuthApi.LoginResult;
}

/**
 * 刷新 accessToken（EA 使用 7 天有效期的签名 token，不做刷新）
 */
export async function refreshTokenApi() {
  return baseRequestClient.post<AuthApi.RefreshTokenResult>(
    '/auth/refresh',
    undefined,
    {
      withCredentials: true,
    },
  );
}

/**
 * 退出登录
 */
export async function logoutApi() {
  // Easy!Appointments tokens are stateless and expire client-side.
}

/**
 * 获取用户权限码（菜单走前端静态路由，这里返回空即可）
 */
export async function getAccessCodesApi() {
  return [] as string[];
}
