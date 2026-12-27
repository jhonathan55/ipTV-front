import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DatePipe, DecimalPipe } from '@angular/common';
import { debounceTime, distinctUntilChanged, firstValueFrom, filter, switchMap } from 'rxjs';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatCardModule } from '@angular/material/card';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatButtonModule } from '@angular/material/button';
import { MatChipsModule } from '@angular/material/chips';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { HttpErrorResponse } from '@angular/common/http';
import {
  CatalogAvailability,
  CatalogOptionsResponse,
  CatalogQuery,
  CatalogResponse,
  CatalogService,
  Provider,
} from './catalog.service';

@Component({
  selector: 'app-root',
  imports: [
    DatePipe,
    DecimalPipe,
    MatToolbarModule,
    MatCardModule,
    MatProgressSpinnerModule,
    MatPaginatorModule,
    MatButtonModule,
    MatChipsModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatAutocompleteModule,
    ReactiveFormsModule,
  ],
  templateUrl: './app.html',
  styleUrl: './app.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  private readonly catalogService = inject(CatalogService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly catalog = signal<CatalogResponse | null>(null);
  protected readonly options = signal<CatalogOptionsResponse | null>(null);
  protected readonly suggestions = computed(() => this.options()?.suggestions ?? []);
  protected readonly providers = signal<Provider[]>([]);
  protected readonly loading = signal(false);
  protected readonly probing = signal(false);
  protected readonly loadingFilters = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly pageSizeOptions = [12, 24, 48];
  protected readonly hasItems = computed(() => (this.catalog()?.items.length ?? 0) > 0);
  protected readonly facets = computed(() => this.catalog()?.facets ?? this.options()?.facets ?? null);
  protected readonly categories = computed(() => this.facets()?.categories ?? []);
  protected readonly languages = computed(() => this.facets()?.languages ?? []);
  protected readonly countries = computed(() => this.facets()?.countries ?? []);
  protected readonly availabilityFacets = computed(() => this.facets()?.availability ?? []);
  protected readonly qualityFacets = computed(() => this.facets()?.quality ?? []);
  protected readonly providerControl = new FormControl('iptv-org', { nonNullable: true });
  protected readonly queryControl = new FormControl('', { nonNullable: true });
  protected readonly categoryControl = new FormControl('', { nonNullable: true });
  protected readonly languageControl = new FormControl('', { nonNullable: true });
  protected readonly countryControl = new FormControl('', { nonNullable: true });
  protected readonly availabilityControl = new FormControl<CatalogAvailability>('all', { nonNullable: true });
  protected readonly sortControl = new FormControl<'relevance' | 'name' | 'status'>('status', { nonNullable: true });
  protected readonly minQualityControl = new FormControl(0, { nonNullable: true });
  protected readonly refreshControl = new FormControl(false, { nonNullable: true });

  constructor() {
    void this.loadProviders();
    void this.loadOptions();
    void this.loadCatalog(0, 24);
    this.queryControl.valueChanges
      .pipe(
        debounceTime(300),
        distinctUntilChanged(),
        filter((query) => query.length === 0 || query.length >= 2),
        switchMap((query) =>
          this.catalogService.getCatalogOptions({
            ...this.buildOptionsQuery(),
            query: query.trim(),
          }),
        ),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (options) => this.options.set(options),
        error: (error: unknown) => console.error('Error loading catalog suggestions', error),
      });
  }

  protected async onPageChange(event: PageEvent): Promise<void> {
    const offset = event.pageIndex * event.pageSize;
    await this.loadCatalog(offset, event.pageSize);
  }

  protected formatCountry(country: string): string {
    const trimmedCountry = country.trim();
    return trimmedCountry.length ? trimmedCountry : 'Sin país';
  }

  protected retry(): void {
    const currentCatalog = this.catalog();
    const offset = currentCatalog?.offset ?? 0;
    const limit = currentCatalog?.limit ?? 24;
    void this.loadCatalog(offset, limit);
  }

  protected async search(): Promise<void> {
    await this.loadOptions();
    await this.loadCatalog(0, this.catalog()?.limit ?? 24);
  }

  protected clearFilters(): void {
    this.queryControl.setValue('');
    this.categoryControl.setValue('');
    this.languageControl.setValue('');
    this.countryControl.setValue('');
    this.availabilityControl.setValue('all');
    this.sortControl.setValue('status');
    this.minQualityControl.setValue(0);
    this.refreshControl.setValue(false);
    void this.search();
  }

  protected hasActiveFilters(): boolean {
    return Boolean(
      this.queryControl.value ||
        this.categoryControl.value ||
        this.languageControl.value ||
        this.countryControl.value ||
        this.minQualityControl.value > 0 ||
        this.availabilityControl.value !== 'all',
    );
  }

  protected getAvailabilityLabel(value: CatalogAvailability): string {
    switch (value) {
      case 'working':
        return 'Funcionando';
      case 'failed':
        return 'Fallidos';
      case 'unknown':
        return 'Sin revisar';
      default:
        return 'Todos';
    }
  }

  protected getProbeLabel(probeOk: boolean | null): string {
    if (probeOk === true) {
      return 'Funcionando';
    }

    if (probeOk === false) {
      return 'Fallido';
    }

    return 'Sin revisar';
  }

  protected async probeVisiblePage(): Promise<void> {
    const currentCatalog = this.catalog();
    if (!currentCatalog?.items.length) {
      return;
    }

    this.probing.set(true);
    this.error.set(null);

    try {
      const response = await firstValueFrom(
        this.catalogService.probeBatch({
          items: currentCatalog.items.slice(0, 24).map((item) => ({
            id: item.id,
            url: item.best_stream_url || item.url,
          })),
          sort: 'status',
        }),
      );

      const resultById = new Map(response.items.map((item) => [item.id, item]));
      this.catalog.set({
        ...currentCatalog,
        items: currentCatalog.items.map((item) => {
          const probeResult = resultById.get(item.id);
          if (!probeResult) {
            return item;
          }

          return {
            ...item,
            probe_ok: probeResult.probe_ok,
            quality_score: probeResult.quality_score,
            probe_success_rate: probeResult.probe_success_rate,
            best_stream_url: probeResult.url || item.best_stream_url,
            url: probeResult.url || item.url,
            probe_detail: probeResult.probe_detail,
            checked_at: probeResult.checked_at,
            cached: probeResult.cached ?? false,
          };
        }),
      });
    } catch (error: unknown) {
      console.error('Error probing visible streams', error);
      this.error.set(this.formatApiError(error, 'No se pudo validar la página visible de canales.'));
    } finally {
      this.probing.set(false);
    }
  }

  protected trackByFacetValue(_: number, item: { value: string }): string {
    return item.value;
  }

  protected trackByProvider(_: number, item: Provider): string {
    return item.id;
  }

  private async loadCatalog(offset: number, limit: number): Promise<void> {
    this.loading.set(true);
    this.error.set(null);

    try {
      const response = await firstValueFrom(this.catalogService.getCatalog(this.buildQuery(offset, limit)));
      this.catalog.set(response);
    } catch (error: unknown) {
      console.error('Error loading IPTV catalog', error);
      this.error.set(this.formatApiError(error, 'No se pudo cargar el catálogo IPTV.'));
    } finally {
      this.loading.set(false);
    }
  }

  private async loadOptions(): Promise<void> {
    this.loadingFilters.set(true);
    try {
      const response = await firstValueFrom(
        this.catalogService.getCatalogOptions({
          ...this.buildOptionsQuery(),
        }),
      );
      this.options.set(response);
    } catch (error: unknown) {
      console.error('Error loading catalog options', error);
    } finally {
      this.loadingFilters.set(false);
    }
  }

  private async loadProviders(): Promise<void> {
    try {
      const response = await firstValueFrom(this.catalogService.getProviders());
      this.providers.set(response.items);
    } catch (error: unknown) {
      console.error('Error loading providers', error);
    }
  }

  private buildQuery(offset: number, limit: number): CatalogQuery {
    return {
      provider: this.providerControl.value,
      country: this.countryControl.value.trim().toLowerCase(),
      language: this.languageControl.value.trim().toLowerCase(),
      category: this.categoryControl.value.trim(),
      query: this.queryControl.value.trim(),
      availability: this.availabilityControl.value,
      minQuality: this.minQualityControl.value,
      offset,
      limit,
      refresh: this.refreshControl.value,
      sort: this.sortControl.value,
    };
  }

  private buildOptionsQuery() {
    return {
      provider: this.providerControl.value,
      country: this.countryControl.value.trim().toLowerCase(),
      language: this.languageControl.value.trim().toLowerCase(),
      category: this.categoryControl.value.trim(),
      query: this.queryControl.value.trim(),
      limit: 10,
      refresh: this.refreshControl.value,
    };
  }

  private formatApiError(error: unknown, fallback: string): string {
    if (!(error instanceof HttpErrorResponse)) {
      return fallback;
    }

    switch (error.status) {
      case 422:
        return 'Revisa los filtros: algunos valores no son válidos.';
      case 429:
        return 'Hay demasiadas búsquedas. Espera unos segundos e inténtalo de nuevo.';
      case 502:
        return 'El directorio IPTV no está disponible temporalmente.';
      case 503:
        return 'Esta funcionalidad opcional no está configurada en el servidor.';
      default:
        return fallback;
    }
  }
}
