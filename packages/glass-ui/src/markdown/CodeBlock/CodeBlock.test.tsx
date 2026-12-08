import {render, waitFor} from '@testing-library/react';
import {expect, it} from 'vitest';
import CodeBlock from './CodeBlock';

it('highlights structured JSON on a cold standalone renderer without application startup', async () => {
    const {container} = render(<CodeBlock language="json">{{value: 42}}</CodeBlock>);
    await waitFor(() =>
        expect(container.querySelector('.token.property')).toHaveTextContent('"value"'),
    );
    expect(container.querySelector('.token.number')).toHaveTextContent('42');
});
