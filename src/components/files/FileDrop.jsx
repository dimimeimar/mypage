import { useRef, useState } from 'react';
import { UploadCloud, X } from 'lucide-react';
import { ACCEPT, fmtSize } from '../../services/filesService';

/* Επιλογή αρχείων με σύρσιμο ή κουμπί. Κρατά τη λίστα μέχρι να πατηθεί «Ανέβασμα». */
const FileDrop = ({ files, setFiles, labels, disabled }) => {
  const input = useRef(null);
  const [over, setOver] = useState(false);

  const add = (list) => {
    const incoming = [...list];
    setFiles((cur) => {
      const key = (f) => `${f.name}:${f.size}`;
      const seen = new Set(cur.map(key));
      return [...cur, ...incoming.filter((f) => !seen.has(key(f)))].slice(0, 15);
    });
  };

  return (
    <div className="files-drop-wrap">
      <div
        className={`files-drop${over ? ' is-over' : ''}${disabled ? ' is-disabled' : ''}`}
        onDragOver={(e) => { e.preventDefault(); if (!disabled) setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); if (!disabled) add(e.dataTransfer.files); }}
      >
        <UploadCloud size={26} aria-hidden="true" />
        <span>
          {labels.drop}{' '}
          <button type="button" className="files-drop__pick" onClick={() => input.current?.click()} disabled={disabled}>{labels.choose}</button>
        </span>
        <input ref={input} type="file" multiple accept={ACCEPT} hidden
          onChange={(e) => { add(e.target.files); e.target.value = ''; }} />
      </div>
      {files.length > 0 && (
        <ul className="files-pending">
          {files.map((f) => (
            <li key={`${f.name}:${f.size}`}>
              <span>{f.name}</span>
              <small>{fmtSize(f.size)}</small>
              <button type="button" onClick={() => setFiles((cur) => cur.filter((x) => x !== f))} aria-label={`✕ ${f.name}`} disabled={disabled}><X size={14} /></button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default FileDrop;
