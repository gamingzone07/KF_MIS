/* "Export ▾" menu — Excel / CSV / PDF / Print, only listing the handlers you pass. */
import { Dropdown } from './Dropdown';
import { Icon } from './Icon';

export interface ExportButtonProps {
  onExcel?: () => void;
  onCsv?: () => void;
  onPdf?: () => void;
  onPrint?: () => void;
  label?: string;
}

export function ExportButton({ onExcel, onCsv, onPdf, onPrint, label = 'Export' }: ExportButtonProps) {
  return (
    <Dropdown trigger={(p) => <button className="btn" {...p}><Icon name="download" />{label}<Icon name="chevronDown" /></button>}>
      {onExcel && <button className="menu-item" onClick={onExcel}><Icon name="excel" />Excel (.xlsx)</button>}
      {onCsv && <button className="menu-item" onClick={onCsv}><Icon name="table" />CSV (.csv)</button>}
      {onPdf && <button className="menu-item" onClick={onPdf}><Icon name="pdf" />PDF document</button>}
      {onPrint && (<><div className="menu-sep" /><button className="menu-item" onClick={onPrint}><Icon name="printer" />Print</button></>)}
    </Dropdown>
  );
}
