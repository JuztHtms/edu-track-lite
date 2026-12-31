import { requireAuth } from '../core/auth.js';
import { searchAcademicPublications } from '../services/references.js';
import {
  renderEmptyBlock,
  renderErrorBlock,
  renderLoadingBlock,
  renderNoticeBanner,
} from '../ui/components.js';
import { escapeHtml } from '../ui/dom.js';
import { renderAppShell } from '../ui/layout.js';

const formEl = document.getElementById('references-search-form');
const queryInput = document.getElementById('ref-query');
const yearInput = document.getElementById('ref-from-year');
const submitBtn = document.getElementById('ref-submit');
const resultsRoot = document.getElementById('references-results-root');

const state = {
  query: '',
  fromYear: '',
  page: 1,
};

function renderInitialState() {
  resultsRoot.innerHTML = renderEmptyBlock({
    title: 'Cari referensi publikasi akademik',
    description:
      'Masukkan kata kunci mata kuliah atau topik penelitian di atas untuk menelusuri publikasi ilmiah dari OpenAlex melalui server PHP.',
  });
}

function renderResults(payload) {
  if (!payload.results || payload.results.length === 0) {
    resultsRoot.innerHTML = renderEmptyBlock({
      title: 'Publikasi tidak ditemukan',
      description: `Tidak ada hasil yang cocok untuk kata kunci "${payload.query}". Coba istilah yang lebih umum atau hapus filter tahun.`,
    });
    return;
  }

  const rowsHtml = payload.results
    .map((item) => {
      const authors = Array.isArray(item.authors) && item.authors.length > 0
        ? item.authors.join(', ')
        : 'Penulis tidak tercatat';
      const metaParts = [
        item.publication_year ? `Tahun ${item.publication_year}` : '',
        item.source ? item.source : '',
        `${item.cited_by_count || 0} sitasi`,
      ].filter(Boolean);

      const safeUrl =
        item.url && /^https?:\/\//i.test(item.url) ? item.url : '';
      const safeOaUrl =
        item.open_access_url && /^https?:\/\//i.test(item.open_access_url)
          ? item.open_access_url
          : '';

      return `
        <li class="record-item">
          <div class="record-top">
            ${
              safeUrl
                ? `<a href="${escapeHtml(safeUrl)}" target="_blank" rel="noopener noreferrer" class="record-title-link">${escapeHtml(item.title)}</a>`
                : `<span class="record-title-text">${escapeHtml(item.title)}</span>`
            }
            <div class="badge-cluster">
              ${item.is_open_access ? '<span class="status-tag status-tag-done">Akses Terbuka</span>' : ''}
              ${item.publication_year ? `<span class="status-tag">${item.publication_year}</span>` : ''}
            </div>
          </div>
          <p class="field-hint mb-0">${escapeHtml(authors)}</p>
          ${item.abstract ? `<p class="record-desc">${escapeHtml(item.abstract)}</p>` : ''}
          <div class="record-meta-row">
            <span class="field-hint">${escapeHtml(metaParts.join(' | '))}</span>
            <div class="row-actions">
              ${
                safeOaUrl
                  ? `<a href="${escapeHtml(safeOaUrl)}" target="_blank" rel="noopener noreferrer" class="btn-edu btn-edu-sm btn-edu-primary">Buka PDF / OA</a>`
                  : ''
              }
              ${
                safeUrl
                  ? `<a href="${escapeHtml(safeUrl)}" target="_blank" rel="noopener noreferrer" class="btn-edu btn-edu-sm">Lihat Sumber</a>`
                  : ''
              }
            </div>
          </div>
        </li>
      `;
    })
    .join('');

  const hasPrev = payload.page > 1;
  const hasNext = payload.page * payload.perPage < payload.total && payload.page < 100;

  resultsRoot.innerHTML = `
    <section class="sheet" aria-label="Hasil pencarian publikasi">
      <div class="sheet-header">
        <h2>Hasil untuk "${escapeHtml(payload.query)}" (${payload.total.toLocaleString('id-ID')} publikasi)</h2>
        <span class="field-hint">Halaman ${payload.page}</span>
      </div>
      <ul class="record-list">${rowsHtml}</ul>
      ${
        hasPrev || hasNext
          ? `
            <div class="sheet-padded border-top d-flex justify-content-between align-items-center gap-2">
              <button type="button" class="btn-edu btn-edu-sm" id="ref-prev-btn" ${hasPrev ? '' : 'disabled'}>Sebelumnya</button>
              <button type="button" class="btn-edu btn-edu-sm" id="ref-next-btn" ${hasNext ? '' : 'disabled'}>Berikutnya</button>
            </div>`
          : ''
      }
    </section>
  `;

  document.getElementById('ref-prev-btn')?.addEventListener('click', () => {
    if (state.page > 1) {
      state.page -= 1;
      executeSearch();
    }
  });
  document.getElementById('ref-next-btn')?.addEventListener('click', () => {
    state.page += 1;
    executeSearch();
  });
}

async function executeSearch() {
  submitBtn.disabled = true;
  submitBtn.textContent = 'Mencari...';
  resultsRoot.innerHTML = renderLoadingBlock('Mencari publikasi akademik melalui OpenAlex...');

  try {
    const result = await searchAcademicPublications({
      query: state.query,
      page: state.page,
      perPage: 10,
      fromYear: state.fromYear,
    });
    renderResults(result);
  } catch (err) {
    resultsRoot.innerHTML = renderErrorBlock({
      title: 'Pencarian referensi gagal',
      message: err?.message || 'Gagal mengambil data publikasi dari /api/openalex_search.php.',
      retryId: 'ref-retry-btn',
    });
    document.getElementById('ref-retry-btn')?.addEventListener('click', executeSearch);
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = 'Cari Publikasi';
  }
}

formEl.addEventListener('submit', (event) => {
  event.preventDefault();
  const q = queryInput.value.trim();
  const fromYear = yearInput.value.trim();

  if (q.length < 2) {
    resultsRoot.innerHTML = renderNoticeBanner({
      variant: 'error',
      message: 'Masukkan kata kunci minimal 2 karakter.',
    });
    queryInput.focus();
    return;
  }

  state.query = q;
  state.fromYear = fromYear;
  state.page = 1;
  executeSearch();
});

async function init() {
  const user = await requireAuth();
  if (!user) return;

  renderAppShell({ activeNav: 'references', user });
  renderInitialState();
}

init();
