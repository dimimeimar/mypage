import { Download, Trash2, FileText } from 'lucide-react';
import { fmtSize } from '../../services/filesService';

/* Λίστα αρχείων (κοινή για μαθητή και admin) */
const dateFmt = (iso, lang) => new Date(iso).toLocaleString(lang === 'en' ? 'en-GB' : 'el-GR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

const FileList = ({ files, lang = 'el', onDownload, onDelete, canDelete = () => false, isNew = () => false, labels, empty }) => {
  if (!files.length) return <p className="files-empty">{empty}</p>;
  return (
    <ul className="files-list">
      {files.map((f) => (
        <li key={f.id} className={isNew(f) ? 'is-new' : ''}>
          <FileText size={18} className="files-list__icon" aria-hidden="true" />
          <div className="files-list__main">
            <button type="button" className="files-list__name" onClick={() => onDownload(f)} title={labels.download}>
              {f.file_name}
            </button>
            <span className="files-list__meta">
              {fmtSize(f.size_bytes)} · {dateFmt(f.created_at, lang)}
              {isNew(f) && <em className="files-badge">{labels.isNew}</em>}
            </span>
            {f.note && <span className="files-list__note">«{f.note}»</span>}
          </div>
          <div className="files-list__actions">
            <button type="button" onClick={() => onDownload(f)} aria-label={`${labels.download}: ${f.file_name}`} title={labels.download}><Download size={16} /></button>
            {canDelete(f) && (
              <button type="button" onClick={() => onDelete(f)} aria-label={`${labels.delete}: ${f.file_name}`} title={labels.delete}><Trash2 size={16} /></button>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
};

export default FileList;
