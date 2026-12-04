import type { RouteRecordRaw } from 'vue-router';

const routes: RouteRecordRaw[] = [
  {
    meta: {
      authority: ['super', 'admin'],
      icon: 'lucide:briefcase-business',
      order: 1,
      title: '智伴夕阳',
    },
    name: 'Office',
    path: '/office',
    children: [
      {
        name: 'OfficeCompanionshipAppointments',
        path: 'appointments',
        component: () => import('#/views/office/appointments/index.vue'),
        meta: {
          authority: ['super', 'admin'],
          icon: 'lucide:calendar-check',
          title: '陪伴预约',
        },
      },
    ],
  },
];

export default routes;
