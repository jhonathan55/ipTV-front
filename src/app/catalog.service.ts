import { HttpClient, HttpParams } from '@angular/common/http';
import { isPlatformBrowser } from '@angular/common';
import { Injectable, PLATFORM_ID, inject } from '@angular/core';
import { Observable } from 'rxjs';

export interface StreamCandidate {
  url: string;
  source: string;
}

export interface CatalogItem {
  id: string;
  name: string;
  url: string;
  category: string;
  language: string;
  country: string;
  source: string;
  tvg_id: string;
  tvg_name: string;
  tvg_logo: string;
  stream_candidates: StreamCandidate[];
  stream_count: number;
  probe_ok: boolean | null;
  healthy_stream_count: number;
  best_stream_url: string;
  best_stream_source: string;
  quality_score: number;
  probe_success_rate: number;
  discovery_provider: string;
  directory_url: string;
  directory_kind: string;
  probe_detail?: string;
  checked_at?: string | null;
  cached?: boolean;
}

export interface CatalogResponse {
  provider: string;
  playlist_url: string;
  total: number;
  offset: number;
  limit: number;
  items: CatalogItem[];
  cached: boolean;
  fetched_at: string;
  facets: CatalogFacets;
}

export interface FacetValue {
  value: string;
  label: string;
  count: number;
}

export interface CatalogFacets {
  categories: FacetValue[];
  languages: FacetValue[];
  countries: FacetValue[];
  availability: FacetValue[];
  quality: FacetValue[];
}

export interface CatalogOptionsResponse {
  suggestions: string[];
  facets: CatalogFacets;
}

export interface Provider {
  id: string;
  name: string;
  repository_url: string;
  playlist_url: string;
  license: string;
  community: boolean;
  note: string;
}

export interface ProviderListResponse {
  items: Provider[];
}

export type CatalogSort = 'relevance' | 'name' | 'status';
export type CatalogAvailability = 'all' | 'working' | 'failed' | 'unknown';

export interface CatalogQuery {
  provider: string;
  country: string;
  language: string;
  category: string;
  query: string;
  availability: CatalogAvailability;
  offset: number;
  limit: number;
  refresh: boolean;
  sort: CatalogSort;
  minQuality: number;
}

export interface CatalogOptionsQuery {
  provider: string;
  country: string;
  language: string;
  category: string;
  query: string;
  limit: number;
  refresh: boolean;
}

export interface ProbeBatchItem {
  id: string;
  url: string;
}

export interface ProbeBatchRequest {
  items: ProbeBatchItem[];
  timeout?: number;
  attempts?: number;
  sort?: 'input' | 'status' | 'quality';
}

export interface ProbeBatchResult {
  url: string;
  probe_ok: boolean;
  probe_status: number | null;
  probe_content_type: string;
  probe_latency_ms: number | null;
  probe_detail: string;
  probe_success_rate: number;
  quality_score: number;
  id: string;
  cached?: boolean;
  checked_at?: string | null;
}

export interface ProbeBatchResponse {
  items: ProbeBatchResult[];
  total: number;
  successful: number;
  failed: number;
}

@Injectable({ providedIn: 'root' })
export class CatalogService {
  private readonly http = inject(HttpClient);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly apiBaseUrl = isPlatformBrowser(this.platformId)
    ? '/api/v1'
    : 'http://127.0.0.1:8000/api/v1';

  getCatalog(query: CatalogQuery): Observable<CatalogResponse> {
    let params = new HttpParams()
      .set('provider', query.provider)
      .set('offset', query.offset)
      .set('limit', query.limit)
      .set('refresh', query.refresh)
      .set('sort', query.sort)
      .set('availability', query.availability)
      .set('min_quality', query.minQuality);

    if (query.country) {
      params = params.set('country', query.country);
    }

    if (query.language) {
      params = params.set('language', query.language);
    }

    if (query.category) {
      params = params.set('category', query.category);
    }

    if (query.query) {
      params = params.set('query', query.query);
    }

    return this.http.get<CatalogResponse>(`${this.apiBaseUrl}/catalog`, { params });
  }

  getCatalogOptions(query: CatalogOptionsQuery): Observable<CatalogOptionsResponse> {
    let params = new HttpParams()
      .set('provider', query.provider)
      .set('limit', query.limit)
      .set('refresh', query.refresh);

    if (query.country) {
      params = params.set('country', query.country);
    }

    if (query.language) {
      params = params.set('language', query.language);
    }

    if (query.category) {
      params = params.set('category', query.category);
    }

    if (query.query) {
      params = params.set('query', query.query);
    }

    return this.http.get<CatalogOptionsResponse>(`${this.apiBaseUrl}/catalog/options`, { params });
  }

  getProviders(): Observable<ProviderListResponse> {
    return this.http.get<ProviderListResponse>(`${this.apiBaseUrl}/providers`);
  }

  probeBatch(payload: ProbeBatchRequest): Observable<ProbeBatchResponse> {
    return this.http.post<ProbeBatchResponse>(`${this.apiBaseUrl}/streams/probe/batch`, payload);
  }
}
