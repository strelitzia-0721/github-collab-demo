import type { RouteRecordRaw } from 'vue-router';

const routes: RouteRecordRaw[] = [
  {
    meta: {
      icon: 'lucide:briefcase-business',
      order: 1,
      title: '办公台',
    },
    name: 'Office',
    path: '/office',
    children: [
      {
        name: 'OfficeAppointments',
        path: 'appointments',
        component: () => import('#/views/office/appointments/index.vue'),
        meta: {
          icon: 'lucide:calendar-check',
          title: '预约管理',
        },
      },
    ],
  },
];

export default routes;