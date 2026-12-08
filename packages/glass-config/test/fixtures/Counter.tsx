import {useEffect, useState} from 'react';

export function Counter({step}: {step: number}) {
    const [count, setCount] = useState(0);
    useEffect(() => {
        const timer = setInterval(() => setCount((value) => value + step), 1000);
        return () => clearInterval(timer);
    }, []);
    return <output>{count}</output>;
}
