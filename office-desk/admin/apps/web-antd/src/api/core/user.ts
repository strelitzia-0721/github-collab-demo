import type { UserInfo } from '@vben/types';

import { useAccessStore } from '@vben/stores';

/**
 * 获取当前登录用户信息（Easy!Appointments）
 */
export async function getUserInfoApi(): Promise<UserInfo> {
  const accessStore = useAccessStore();

  const response = await fetch('/ea-api/v1/auth/me', {
    headers: accessStore.accessToken
      ? { Authorization: `Bearer ${accessStore.accessToken}` }
      : {},
  });

  if (!response.ok) {
    throw new Error('获取用户信息失败');
  }

  const me = await response.json();

  return {
    desc: 'Easy!Appointments 管理员',
    userId: String(me.id),
    username: me.username,
    realName: me.realName,
    email: me.email,
    avatar: '',
    roles: [me.roleId === 1 ? 'super' : 'admin'],
    homePath: '/office/appointments',
    token: accessStore.accessToken ?? '',
  };
}
