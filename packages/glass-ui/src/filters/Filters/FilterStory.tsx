import {useState} from 'react';
import {Persons} from '../../lib/icons';
import {FilterMenu} from '../FilterMenu/FilterMenu';
import {Filters} from './FilterBar';

const LABELS = ['Status', 'Author', 'Review'];
const EMPTY = LABELS.map(() => [] as string[]);

/** Data-free catalog example, also exercised by the browser interaction gate. */
export const FilterStory = () => {
    const [values, setValues] = useState(EMPTY);
    const [longLabels, setLongLabels] = useState(false);
    const count = values.reduce((sum, value) => sum + value.length, 0);
    return (
        <div
            style={{width: '100%', maxWidth: 680, display: 'grid', gap: 24}}
            data-testid="dg-filter-story"
        >
            <button type="button" onClick={() => setLongLabels((value) => !value)}>
                Change labels
            </button>
            <Filters activeCount={count} onClear={() => setValues(EMPTY)}>
                {LABELS.map((label, index) => (
                    <FilterMenu
                        key={label}
                        label={longLabels ? `${label}: a very long translated filter label` : label}
                        icon={Persons}
                        value={values[index]}
                        options={[
                            {value: 'active', content: 'Active'},
                            {value: 'paused', content: 'Paused'},
                        ]}
                        onChange={(next) =>
                            setValues((current) =>
                                current.map((value, i) => (i === index ? next : value)),
                            )
                        }
                    />
                ))}
            </Filters>
            <output aria-label="Selected filters">Selected: {count}</output>
            <button type="button">After filters</button>
        </div>
    );
};
