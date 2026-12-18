import type { Protocol } from '../../domain/types';
import { protocolJson } from '../../io/protocolFile';
import { protocolSheets } from '../../io/protocolSheets';
import type { Sheet } from '../../io/table';
import { writeXlsx } from '../../io/xlsx';
import { download, fileName } from '../../ui/download';

const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

export function downloadSheets(sheets: Sheet[], name: string): void {
  download(new Blob([writeXlsx(sheets)], { type: XLSX }), `${name}.xlsx`);
}
export const downloadProtocolSheets = (p: Protocol) => {
  downloadSheets(protocolSheets(p), fileName('protocol', p.name));
};
export const downloadProtocolJson = (p: Protocol) => {
  const content = new Blob([protocolJson(p)], { type: 'application/json' });
  download(content, `${fileName('protocol', p.name)}.json`);
};
