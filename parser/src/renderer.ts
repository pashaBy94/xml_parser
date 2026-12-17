/**
 * This file will automatically be loaded by vite and run in the "renderer" context.
 * To learn more about the differences between the "main" and the "renderer" context in
 * Electron, visit:
 *
 * https://electronjs.org/docs/tutorial/process-model
 *
 * By default, Node.js integration in this file is disabled. When enabling Node.js integration
 * in a renderer process, please be aware of potential security implications. You can read
 * more about security risks here:
 *
 * https://electronjs.org/docs/tutorial/security
 */

import './index.css';

type XmlTarget =
  | { kind: 'text'; element: Element }
  | { kind: 'attribute'; element: Element; name: string };

interface XmlTable {
  headers: string[];
  rows: XmlTarget[][];
  rowCount: number;
  description: string;
}

const app = document.createElement('main');
app.className = 'app';
app.innerHTML = `
  <header class="toolbar">
    <div class="toolbar-title">XML Table Editor</div>
    <div id="fileName" class="file-name"></div>
    <button id="openButton" type="button">Открыть XML</button>
    <button id="saveButton" class="primary" type="button" disabled>Сохранить XML</button>
  </header>
  <section class="content">
    <div id="status" class="status">Выберите XML-файл для редактирования</div>
    <div id="tableArea" class="empty">
      <div><strong>XML-файл не открыт</strong>Нажмите «Открыть XML»</div>
    </div>
  </section>
`;
document.body.replaceChildren(app);

const openButton = document.querySelector<HTMLButtonElement>('#openButton')!;
const saveButton = document.querySelector<HTMLButtonElement>('#saveButton')!;
const fileNameElement = document.querySelector<HTMLDivElement>('#fileName')!;
const statusElement = document.querySelector<HTMLDivElement>('#status')!;
const tableArea = document.querySelector<HTMLDivElement>('#tableArea')!;

let xmlDocument: XMLDocument | null = null;
let currentFileName = '';
let currentTable: XmlTable | null = null;

const localName = (element: Element) => element.localName || element.tagName;

function getElementValue(element: Element): string {
  if (element.children.length === 0) return element.textContent ?? '';
  return element.textContent ?? '';
}

function setTargetValue(target: XmlTarget, value: string): void {
  if (target.kind === 'attribute') {
    target.element.setAttribute(target.name, value);
    return;
  }

  target.element.replaceChildren(document.createTextNode(value));
}

function getTargetValue(target: XmlTarget): string {
  if (target.kind === 'attribute') {
    return target.element.getAttribute(target.name) ?? '';
  }
  return getElementValue(target.element);
}

function findRepeatedRows(document: XMLDocument): {
  rows: Element[];
  description: string;
} | null {
  const allElements = Array.from(document.getElementsByTagName('*'));
  let bestRows: Element[] = [];
  let bestDescription = '';
  let bestScore = 0;

  for (const parent of allElements) {
    const children = Array.from(parent.children);
    const groups = new Map<string, Element[]>();

    for (const child of children) {
      const name = `${child.namespaceURI ?? ''}|${localName(child)}`;
      const group = groups.get(name);
      if (group) {
        group.push(child);
      } else {
        groups.set(name, [child]);
      }
    }

    for (const [_, group] of groups) {
      if (group.length < 1) continue;
      const columns = new Set<string>();
      for (const row of group) {
        for (const child of Array.from(row.children))
          columns.add(localName(child));
        for (const attribute of Array.from(row.attributes)) {
          columns.add(`@${attribute.name}`);
        }
      }
      const rowTag = localName(group[0]);
      const score = group.length * 10 + columns.size;
      if (group.length >= 2 && score > bestScore) {
        bestRows = group;
        bestScore = score;
        bestDescription = `Повторяющиеся элементы «${rowTag}»`;
      }
    }
  }

  if (bestRows.length > 0) {
    return { rows: bestRows, description: bestDescription };
  }

  const root = document.documentElement;
  if (root) {
    const fields = Array.from(root.children);
    if (fields.length > 0)
      return { rows: [root], description: 'Корневой элемент' };
  }
  return null;
}

function buildTable(document: XMLDocument): XmlTable | null {
  const found = findRepeatedRows(document);
  if (!found) return null;

  const spreadsheetRows = found.rows.filter((row) => localName(row) === 'Row');
  if (
    spreadsheetRows &&
    spreadsheetRows.some((row) =>
      Array.from(row.children).some((child) => localName(child) === 'Cell'),
    )
  ) {
    let maxColumns = 0;
    for (const row of spreadsheetRows) {
      let columnCount = 0;
      for (const child of Array.from(row.children)) {
        if (localName(child) === 'Cell') columnCount += 1;
      }
      maxColumns = Math.max(maxColumns, columnCount);
    }
    if (maxColumns > 0) {
      const getCellValue = (cell: Element): string => {
        const data = Array.from(cell.children).find(
          (child) => localName(child) === 'Data',
        );
        return data ? (data.textContent ?? '') : (cell.textContent ?? '');
      };

      const firstCells = Array.from(spreadsheetRows[0].children).filter(
        (child) => localName(child) === 'Cell',
      );
      const firstRowLooksLikeHeaders =
        spreadsheetRows.length > 1 &&
        firstCells.every((cell) => getCellValue(cell).trim() !== '');

      const firstRowOffset = firstRowLooksLikeHeaders ? 1 : 0;
      const dataRows = spreadsheetRows.slice(firstRowOffset);
      const headers = Array.from({ length: maxColumns }, (_, index) => {
        if (firstRowLooksLikeHeaders) {
          const cell = firstCells[index];
          return cell ? getCellValue(cell) : `Колонка ${index + 1}`;
        }
        return `Колонка ${index + 1}`;
      });

      const rows = dataRows.map((row) => {
        const cells = Array.from(row.children).filter(
          (child) => localName(child) === 'Cell',
        );
        return headers.map((_, index) => {
          const cell = cells[index];
          if (!cell) {
            const missing = document.createElementNS(row.namespaceURI, 'Cell');
            row.append(missing);
            const data = document.createElementNS(row.namespaceURI, 'Data');
            missing.append(data);
            return { kind: 'text', element: data } as XmlTarget;
          }
          const data = Array.from(cell.children).find(
            (child) => localName(child) === 'Data',
          );
          return {
            kind: 'text',
            element: data ?? cell,
          } as XmlTarget;
        });
      });

      return {
        headers,
        rows,
        rowCount: rows.length,
        description: 'Формат таблицы SpreadsheetML',
      };
    }
  }

  const headers: string[] = [];

  for (const row of found.rows) {
    for (const child of Array.from(row.children)) {
      const name = localName(child);
      if (!headers.includes(name)) {
        headers.push(name);
      }
    }
    for (const attribute of Array.from(row.attributes)) {
      const name = `@${attribute.name}`;
      if (!headers.includes(name)) {
        headers.push(name);
      }
    }
  }

  // If rows are only wrapper elements with no direct fields, try their direct row text.
  if (headers.length === 0) {
    headers.push('Значение');
  }

  const rows = found.rows.map((row) => {
    const children = Array.from(row.children);
    return headers.map((header) => {
      if (header === 'Значение') {
        return { kind: 'text', element: row } as XmlTarget;
      }
      if (header.startsWith('@')) {
        const name = header.slice(1);
        if (!row.hasAttribute(name)) {
          return { kind: 'attribute', element: row, name } as XmlTarget;
        }
        return { kind: 'attribute', element: row, name } as XmlTarget;
      }

      const element = children.find((child) => localName(child) === header);
      if (element) return { kind: 'text', element } as XmlTarget;

      const elementNamespace = row.namespaceURI;
      const missing = document.createElementNS(elementNamespace, header);
      row.append(missing);
      return { kind: 'text', element: missing } as XmlTarget;
    });
  });

  return {
    headers,
    rows,
    rowCount: found.rows.length,
    description: found.description,
  };
}

function renderTable(table: XmlTable): void {
  const pageSize = 100;
  let currentPage = 0;
  const filters = table.headers.map(() => '');
  const tableWrap = document.createElement('div');
  tableWrap.className = 'table-wrap';
  const htmlTable = document.createElement('table');

  const thead = document.createElement('thead');
  const headerRow = document.createElement('tr');
  const numberHead = document.createElement('th');
  numberHead.textContent = '#';
  headerRow.append(numberHead);
  for (const header of table.headers) {
    const th = document.createElement('th');
    th.textContent = header;
    th.title = header;
    headerRow.append(th);
  }
  const filterRow = document.createElement('tr');
  const emptyFilterCell = document.createElement('th');
  emptyFilterCell.textContent = '';
  filterRow.append(emptyFilterCell);
  const filterInputs: HTMLInputElement[] = [];
  table.headers.forEach((header, columnIndex) => {
    const th = document.createElement('th');
    const input = document.createElement('input');
    input.className = 'column-search';
    input.type = 'search';
    input.placeholder = 'Поиск...';
    input.setAttribute('aria-label', `Поиск по колонке ${header}`);
    input.addEventListener('input', () => {
      filters[columnIndex] = input.value.trim().toLocaleLowerCase();
      currentPage = 0;
      window.clearTimeout(searchTimeout);
      searchTimeout = window.setTimeout(() => {
        tableWrap.scrollTop = 0;
        renderPage();
      }, 150);
    });
    filterInputs.push(input);
    th.append(input);
    filterRow.append(th);
  });
  thead.append(headerRow, filterRow);

  const tbody = document.createElement('tbody');
  const pageInfo = document.createElement('div');
  pageInfo.className = 'pagination-info';
  const previousButton = document.createElement('button');
  previousButton.type = 'button';
  previousButton.textContent = 'Назад';
  const nextButton = document.createElement('button');
  nextButton.type = 'button';
  nextButton.textContent = 'Вперёд';
  const pagination = document.createElement('div');
  pagination.className = 'pagination';
  const resetButton = document.createElement('button');
  resetButton.type = 'button';
  resetButton.textContent = 'Сбросить поиск';
  resetButton.addEventListener('click', () => {
    window.clearTimeout(searchTimeout);
    filters.fill('');
    filterInputs.forEach((input) => {
      input.value = '';
    });
    currentPage = 0;
    renderPage();
    tableWrap.scrollTop = 0;
  });
  previousButton.addEventListener('click', () => {
    if (currentPage > 0) {
      currentPage -= 1;
      renderPage();
      tableWrap.scrollTop = 0;
    }
  });
  nextButton.addEventListener('click', () => {
    const pageCount = Math.ceil(getFilteredRows().length / pageSize);
    if (currentPage + 1 < pageCount) {
      currentPage += 1;
      renderPage();
      tableWrap.scrollTop = 0;
    }
  });

  function getFilteredRows(): number[] {
    const activeFilters = filters
      .map((value, index) => ({ value, index }))
      .filter(({ value }) => value.length > 0);
    if (activeFilters.length === 0) {
      return table.rows.map((_, index) => index);
    }

    const result: number[] = [];
    table.rows.forEach((targets, rowIndex) => {
      const matches = activeFilters.every(({ value, index }) =>
        getTargetValue(targets[index]).toLocaleLowerCase().includes(value),
      );
      if (matches) result.push(rowIndex);
    });
    return result;
  }

  function renderPage(): void {
    const filteredRows = getFilteredRows();
    const pageCount = Math.ceil(filteredRows.length / pageSize);
    currentPage = Math.min(currentPage, Math.max(0, pageCount - 1));
    const start = currentPage * pageSize;
    const pageRows = filteredRows.slice(start, start + pageSize);
    const fragment = document.createDocumentFragment();

    for (const rowIndex of pageRows) {
      const targets = table.rows[rowIndex];
      const tr = document.createElement('tr');
      const numberCell = document.createElement('td');
      numberCell.className = 'row-number';
      numberCell.textContent = String(rowIndex + 1);
      tr.append(numberCell);

      targets.forEach((target, columnIndex) => {
        const td = document.createElement('td');
        const input = document.createElement('input');
        input.type = 'text';
        input.value = getTargetValue(target);
        input.title = table.headers[columnIndex];

        input.addEventListener('input', () => {
          setTargetValue(target, input.value);
        });
        input.addEventListener('change', renderPage);
        td.append(input);
        tr.append(td);
      });
      fragment.append(tr);
    }

    tbody.replaceChildren(fragment);
    const shownStart = filteredRows.length === 0 ? 0 : start + 1;
    const shownEnd = start + pageRows.length;
    pageInfo.textContent = `Страница ${pageCount === 0 ? 0 : currentPage + 1} из ${pageCount} · Показано ${shownStart}–${shownEnd} из ${filteredRows.length}`;
    previousButton.disabled = currentPage === 0;
    nextButton.disabled = currentPage + 1 >= pageCount;
  }

  let searchTimeout = 0;
  pagination.append(resetButton, pageInfo, previousButton, nextButton);

  htmlTable.append(thead, tbody);
  tableWrap.append(htmlTable);
  tableArea.className = 'table-area';
  tableArea.replaceChildren(tableWrap, pagination);
  renderPage();
  statusElement.textContent = `${table.rowCount} строк, ${table.headers.length} колонок · ${table.description}`;
  saveButton.disabled = false;
}

openButton.addEventListener('click', async () => {
  openButton.disabled = true;
  try {
    const result = await window.xmlEditor.openXml();
    if (result.canceled) return;
    if (result.error) {
      statusElement.textContent = `Не удалось открыть файл: ${result.error}`;
      return;
    }
    if (!result.content) return;

    statusElement.textContent = 'Обрабатывается XML-файл…';
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => resolve()),
    );

    const parser = new DOMParser();
    const parsed = parser.parseFromString(result.content, 'application/xml');
    const parserError = parsed.querySelector('parsererror');
    if (parserError) {
      statusElement.textContent =
        'Не удалось прочитать XML: файл содержит ошибку разметки';
      return;
    }

    xmlDocument = parsed;
    currentFileName = result.fileName ?? 'document.xml';
    fileNameElement.textContent = currentFileName;
    fileNameElement.title = result.filePath ?? currentFileName;

    currentTable = buildTable(parsed);
    if (!currentTable) {
      tableArea.className = 'empty';
      tableArea.innerHTML =
        '<div><strong>Таблица не найдена</strong>XML не содержит повторяющихся строк</div>';
      saveButton.disabled = false;
      statusElement.textContent =
        'XML открыт, но подходящие табличные строки не обнаружены';
      return;
    }
    renderTable(currentTable);
  } catch (error) {
    statusElement.textContent = `Не удалось обработать XML: ${error instanceof Error ? error.message : String(error)}`;
  } finally {
    openButton.disabled = false;
  }
});

saveButton.addEventListener('click', async () => {
  if (!xmlDocument) return;
  const content = new XMLSerializer().serializeToString(xmlDocument);
  const result = await window.xmlEditor.saveXml(content, currentFileName);
  if (result.canceled) return;
  if (result.error) {
    statusElement.textContent = `Не удалось сохранить файл: ${result.error}`;
    return;
  }
  statusElement.textContent = `Файл сохранён: ${result.filePath}`;
});
