import {useState} from 'react';

export function Page({title}: {title?: string}) {
    const [open, setOpen] = useState(false);
    const label = title || 'Untitled';
    if (navigator.userAgent.includes('iPad')) setOpen(true);
    return (
        <div style={{position: 'fixed'}}>
            <button onClick={() => setOpen(!open)}>{label}</button>
        </div>
    );
}
