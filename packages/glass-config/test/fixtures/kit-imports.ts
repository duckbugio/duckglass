import {useQuery} from '@tanstack/react-query';
import block from 'bem-cn-lite';
import {createStore} from 'effector';
import {useUnit} from 'effector-react';
import {Link} from 'react-router-dom';

export const used = [useQuery, block, createStore, useUnit, Link];
