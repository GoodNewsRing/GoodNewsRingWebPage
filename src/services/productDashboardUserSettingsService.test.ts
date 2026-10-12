import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

async function loadService() {
  vi.resetModules();
  vi.doMock('./api', () => ({
    default: { get: vi.fn(), put: vi.fn(), post: vi.fn(), delete: vi.fn() },
  }));
  const api = (await import('./api')).default as unknown as {
    get: ReturnType<typeof vi.fn>;
    put: ReturnType<typeof vi.fn>;
    post: ReturnType<typeof vi.fn>;
    delete: ReturnType<typeof vi.fn>;
  };
  const { productDashboardUserSettingsService } = await import('./productDashboardUserSettingsService');
  for (const method of [api.get, api.put, api.post, api.delete]) {
    method.mockResolvedValue({ data: { saved: true } });
  }
  return { api, service: productDashboardUserSettingsService };
}

describe('productDashboardUserSettingsService', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', { getItem: () => null });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.doUnmock('./api');
    vi.resetModules();
  });

  test('loads, replaces and resets the settings for one product', async () => {
    const { api, service } = await loadService();

    await expect(service.getUserSettings(4)).resolves.toEqual({ saved: true });
    expect(api.get).toHaveBeenCalledWith('/products/4/dashboard/settings');

    await service.updateUserSettings(4, { theme_id: 'ocean-deep' });
    expect(api.put).toHaveBeenCalledWith('/products/4/dashboard/settings', { theme_id: 'ocean-deep' });

    await service.resetUserSettings(4);
    expect(api.post).toHaveBeenCalledWith('/products/4/dashboard/settings/reset');
  });

  test('the narrow helpers only forward their own fields', async () => {
    const { api, service } = await loadService();

    await service.updateVoiceSettings(4, { voice_enabled: true, voice_speed: 1.2 });
    await service.updateThemeSettings(4, 'neon-tech');
    await service.updateDisplaySettings(4, { auto_refresh: false, refresh_interval: 15 });
    await service.updateNotificationSettings(4, true);
    await service.updateFavoriteThemes(4, ['a', 'b']);
    await service.updateBackgroundSettings(4, { background_opacity: 0.4 });

    expect(api.put.mock.calls.map((call) => call[1])).toEqual([
      { voice_enabled: true, voice_speed: 1.2 },
      { theme_id: 'neon-tech' },
      { auto_refresh: false, refresh_interval: 15 },
      { notification_enabled: true },
      { favorite_themes: ['a', 'b'] },
      { background_opacity: 0.4 },
    ]);
    expect(new Set(api.put.mock.calls.map((call) => call[0]))).toEqual(
      new Set(['/products/4/dashboard/settings']),
    );
  });

  test('uploads the image as multipart form data under the image field', async () => {
    const { api, service } = await loadService();
    api.post.mockResolvedValue({ data: { url: '/img.png', settings: { saved: true } } });
    const file = new File(['pixels'], 'bg.png', { type: 'image/png' });

    const result = await service.uploadBackgroundImage(4, file);

    expect(result).toEqual({ url: '/img.png', settings: { saved: true } });
    const [path, body, config] = api.post.mock.calls[0];
    expect(path).toBe('/products/4/dashboard/background-image');
    expect(body).toBeInstanceOf(FormData);
    expect((body as FormData).get('image')).toBe(file);
    expect(config).toEqual({ headers: { 'Content-Type': 'multipart/form-data' } });
  });

  test('deletes the background image and returns the server payload', async () => {
    const { api, service } = await loadService();
    api.delete.mockResolvedValue({ data: { message: 'removed', settings: { saved: true } } });

    await expect(service.deleteBackgroundImage(4)).resolves.toEqual({
      message: 'removed',
      settings: { saved: true },
    });
    expect(api.delete).toHaveBeenCalledWith('/products/4/dashboard/background-image');
  });
});
