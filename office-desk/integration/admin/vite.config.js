import {defineConfig} from 'vite';
import vue from '@vitejs/plugin-vue';
import {mkdirSync,copyFileSync} from 'node:fs';
mkdirSync('.generated',{recursive:true});
const src='../../admin/apps/web-antd/src/';
copyFileSync(src+'views/office/appointments/index.vue','.generated/App.vue');
copyFileSync(src+'api/office/companionship.ts','.generated/companionship.ts');
export default defineConfig({base:'/admin-ui/',plugins:[vue()],resolve:{alias:{'#/api/office/appointment-summary':new URL('../../portal/appointment-summary.mjs',import.meta.url).pathname.replace(/^\/([A-Z]:)/i,'$1'),'#/api/office/companionship':new URL('./.generated/companionship.ts',import.meta.url).pathname.replace(/^\/([A-Z]:)/i,'$1')}}});