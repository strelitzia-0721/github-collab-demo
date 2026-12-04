<template><web-view :src="url" /></template>
<script>
export default {
  data() {
    return {url: (process.env.VUE_APP_COMPANION_ORIGIN || 'http://127.0.0.1:18960') + '/student.html'}
  }
}
</script>