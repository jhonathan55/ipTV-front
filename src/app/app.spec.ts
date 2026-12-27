import { TestBed } from '@angular/core/testing';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { App } from './app';

describe('App', () => {
  let httpTestingController: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpTestingController = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTestingController.verify();
  });

  function flushInitialRequests(): void {
    const providersRequest = httpTestingController.expectOne('/api/v1/providers');
    providersRequest.flush({
      items: [
        {
          id: 'iptv-org',
          name: 'IPTV Org',
          repository_url: 'https://github.com/iptv-org/iptv',
          playlist_url: 'https://iptv-org.github.io/iptv/index.m3u',
          license: 'MIT',
          community: true,
          note: '',
        },
      ],
    });

    const optionsRequest = httpTestingController.expectOne(
      '/api/v1/catalog/options?provider=iptv-org&limit=10&refresh=false',
    );
    optionsRequest.flush({
      suggestions: [],
      facets: {
        categories: [],
        languages: [],
        countries: [],
        availability: [],
        quality: [],
      },
    });

    const request = httpTestingController.expectOne(
      '/api/v1/catalog?provider=iptv-org&offset=0&limit=24&refresh=false&sort=status&availability=all&min_quality=0',
    );

    request.flush({
      provider: 'iptv-org',
      playlist_url: 'https://iptv-org.github.io/iptv/index.m3u',
      total: 1,
      offset: 0,
      limit: 24,
      items: [],
      cached: true,
      fetched_at: '2026-12-14T03:24:55.134287Z',
      facets: {
        categories: [],
        languages: [],
        countries: [],
        availability: [],
        quality: [],
      },
    });
  }

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    flushInitialRequests();
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('should render title', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    flushInitialRequests();
    await fixture.whenStable();
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('h1')?.textContent).toContain('IPTV Lounge');
  });

  it('should probe visible page streams', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    flushInitialRequests();
    await fixture.whenStable();

    const app = fixture.componentInstance as any;
    app.catalog.set({
      provider: 'iptv-org',
      playlist_url: 'https://iptv-org.github.io/iptv/index.m3u',
      total: 1,
      offset: 0,
      limit: 24,
      cached: true,
      fetched_at: '2026-12-14T03:24:55.134287Z',
      facets: {
        categories: [],
        languages: [],
        countries: [],
        availability: [],
        quality: [],
      },
      items: [
        {
          id: 'a1',
          name: 'Test Channel',
          url: 'https://example.com/stream.m3u8',
          category: 'General',
          language: 'spa',
          country: 'cl',
          source: 'src',
          tvg_id: '',
          tvg_name: '',
          tvg_logo: '',
          stream_candidates: [],
          stream_count: 1,
          probe_ok: null,
          healthy_stream_count: 0,
          best_stream_url: 'https://example.com/stream.m3u8',
          best_stream_source: '',
          quality_score: 0,
          probe_success_rate: 0,
          discovery_provider: 'iptv-org',
          directory_url: '',
          directory_kind: 'community',
        },
      ],
    });

    const probePromise = app.probeVisiblePage();

    const probeRequest = httpTestingController.expectOne('/api/v1/streams/probe/batch');
    expect(probeRequest.request.method).toBe('POST');
    probeRequest.flush({
      items: [
        {
          id: 'a1',
          url: 'https://example.com/stream.m3u8',
          probe_ok: true,
          probe_status: 200,
          probe_content_type: 'application/vnd.apple.mpegurl',
          probe_latency_ms: 120,
          probe_detail: 'ok',
          probe_success_rate: 1,
          quality_score: 100,
        },
      ],
      total: 1,
      successful: 1,
      failed: 0,
    });

    await probePromise;
    await fixture.whenStable();
    expect(app.catalog().items[0].probe_ok).toBe(true);
    expect(app.catalog().items[0].quality_score).toBe(100);
  });
});
