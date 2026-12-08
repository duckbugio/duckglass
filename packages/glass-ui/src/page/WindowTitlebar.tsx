import {useEffect} from 'react';
import {installMacTitlebarBehavior} from '../platform/macWindowAppearance';
import './WindowTitlebar.scss';

export const WindowTitlebar = () => {
    useEffect(installMacTitlebarBehavior, []);
    return <div className="dg-window-titlebar" data-tauri-drag-region aria-hidden="true" />;
};
