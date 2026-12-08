import {expect, it} from 'vitest';
import {scrollEdges} from './useScrollEdges';

it('fades only the end that hides content, none at rest', () => {
    expect(scrollEdges({scrollTop: 0, clientHeight: 500, scrollHeight: 500})).toEqual({
        top: false,
        bottom: false,
    });
    expect(scrollEdges({scrollTop: 0, clientHeight: 500, scrollHeight: 800})).toEqual({
        top: false,
        bottom: true,
    });
    expect(scrollEdges({scrollTop: 300, clientHeight: 500, scrollHeight: 800})).toEqual({
        top: true,
        bottom: false,
    });
    expect(scrollEdges({scrollTop: 100, clientHeight: 500, scrollHeight: 800})).toEqual({
        top: true,
        bottom: true,
    });
});
