const { test } = require('@playwright/test');
const { captureAuthentication } = require('./helpers/auth-setup');

test('authenticate', async () => {
  await captureAuthentication();
});