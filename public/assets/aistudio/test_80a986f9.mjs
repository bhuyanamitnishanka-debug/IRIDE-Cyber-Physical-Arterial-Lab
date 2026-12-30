import {makeGrid,astar,toCell} from './src/swarm_ai.js';
const g=makeGrid([[10,3],[10,4]]);const a=astar(g,toCell(6,-4),toCell(-2,1.3),'car');const b=astar(g,toCell(6,4),toCell(-2,2.0),'boat');
console.log(a&&a.length,b&&b.length, a.every(([i,j])=>g.walkable(i,j,'car')));