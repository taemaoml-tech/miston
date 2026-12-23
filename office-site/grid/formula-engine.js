/* Formula engine for MIST Grid. Uses a tokenizer and Pratt parser; never evals input. */
evaluate = function(formula, stack = new Set(), currentSheet = sheet()) {
  const source = String(formula).replace(/^\s*=/, '');
  const re = /\s*(?:('(?:[^']|'')+'|[A-Za-z_][A-Za-z0-9_ ]*)!\$?[A-Z]{1,3}\$?\d+|\$?[A-Z]{1,3}\$?\d+|"(?:[^"]|"")*"|(?:\d+\.\d+|\d+)(?:[Ee][+-]?\d+)?|<=|>=|<>|[A-Za-z_][A-Za-z_0-9]*|[+*/^&=<>(),:%-])\s*/giy;
  const tokens = []; let at = 0;
  while (at < source.length) { re.lastIndex = at; const m = re.exec(source); if (!m) throw Error('Некоректна формула біля: ' + source.slice(at, at + 10)); tokens.push(m[0].trim()); at = re.lastIndex; }
  let p = 0;
  const precedence = { '=':1, '<>':1, '<':1, '>':1, '<=':1, '>=':1, '&':2, '+':3, '-':3, '*':4, '/':4, '%':4, '^':5 };
  const cellPattern = /^\$?([A-Z]{1,3})\$?(\d+)$/i;
  function readCell(ref) {
    const bang = ref.lastIndexOf('!'); let sh = currentSheet;
    if (bang >= 0) { let name = ref.slice(0, bang); ref = ref.slice(bang + 1); if (name[0] === "'") name = name.slice(1, -1).replace(/''/g, "'"); sh = book.sheets.find(x => x.name.toLowerCase() === name.toLowerCase()); if (!sh) throw Error('#REF!'); }
    const a = ref.replaceAll('$', '').toUpperCase(); if (!cellPattern.test(a)) throw Error('#REF!');
    if (stack.has(`${book.id}:${sh.name}:${a}`)) throw Error('#CYCLE!');
    const v = String(sh.cells[a]?.v ?? ''); if (!v) return '';
    if (v.startsWith('=')) { const key = `${book.id}:${sh.name}:${a}`; stack.add(key); try { return evaluate.call(null, v, stack, sh); } finally { stack.delete(key); } }
    if (/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(v.trim())) return Number(v);
    if (/^true$/i.test(v)) return true; if (/^false$/i.test(v)) return false; return v;
  }
  function range(a, b, targetSheet = currentSheet) {
    const bang=String(a).lastIndexOf('!');if(bang>=0){let name=String(a).slice(0,bang);if(name[0]==="'")name=name.slice(1,-1).replace(/''/g,"'");targetSheet=book.sheets.find(x=>x.name.toLowerCase()===name.toLowerCase());if(!targetSheet)throw Error('#REF!');a=String(a).slice(bang+1);}
    const x = parseAddr(a.replaceAll('$','')), y = parseAddr(b.replaceAll('$','')), out = [];
    for (let r = Math.min(x.r,y.r); r <= Math.min(y.r, x.r + 10000); r++) { const row=[]; for (let c = Math.min(x.c,y.c); c <= Math.min(y.c, x.c + 1000); c++) row.push(readCell(`${targetSheet.name}!${addr(c,r)}`)); out.push(row); }
    return out;
  }
  const flatten = x => (Array.isArray(x)?x.flat(Infinity):[x]), num = x => { const n = Number(x); return Number.isFinite(n) ? n : 0; }, truth = x => !(x === false || x === 0 || x === '' || x == null);
  function call(name, args) {
    const all = flatten(args), numbers = all.filter(x => typeof x === 'number' && Number.isFinite(x));
    const criterion = (v,c) => { const m = /^(>=|<=|<>|>|<|=)(.*)$/.exec(String(c)); const rhs = m ? m[2] : String(c), op = m?.[1] || '='; const a = Number(v), b = Number(rhs); const same = Number.isFinite(a) && Number.isFinite(b) ? a === b : String(v).toLowerCase() === rhs.toLowerCase(); return op==='='?same:op==='<>'?!same:op==='>'?a>b:op==='<'?a<b:op==='>='?a>=b:a<=b; };
    switch(name) {
      case 'SUM': return numbers.reduce((a,b)=>a+b,0);
      case 'AVERAGE': case 'AVERAGEIF': { let vals=numbers; if(name==='AVERAGEIF'){ const data=flatten(args[0]), c=args[1]; vals=data.filter(v=>criterion(v,c)).map(Number).filter(Number.isFinite); } return vals.length?vals.reduce((a,b)=>a+b,0)/vals.length:'#DIV/0!'; }
      case 'MIN': return numbers.length?Math.min(...numbers):0; case 'MAX': return numbers.length?Math.max(...numbers):0;
      case 'COUNT': return numbers.length; case 'COUNTA': return all.filter(x=>x!==''&&x!=null).length;
      case 'COUNTIF': return flatten(args[0]).filter(v=>criterion(v,args[1])).length;
      case 'SUMIF': { const data=flatten(args[0]), sum=args[2]?flatten(args[2]):data; return data.reduce((s,v,i)=>s+(criterion(v,args[1])?num(sum[i]):0),0); }
      case 'IF': return truth(args[0])?args[1]??true:args[2]??false; case 'AND': return all.every(truth); case 'OR': return all.some(truth); case 'NOT': return !truth(args[0]);
      case 'ROUND': { const k=10**num(args[1]); return Math.round((num(args[0])+Number.EPSILON)*k)/k; } case 'ABS': return Math.abs(num(args[0])); case 'SQRT': return num(args[0])<0?'#NUM!':Math.sqrt(num(args[0])); case 'POWER': return num(args[0])**num(args[1]);
      case 'CONCAT': case 'CONCATENATE': return all.join(''); case 'LEFT': return String(args[0]??'').slice(0,args[1]===undefined?1:Math.max(0,num(args[1]))); case 'RIGHT': return String(args[0]??'').slice(-Math.max(0,args[1]===undefined?1:num(args[1]))); case 'MID': return String(args[0]??'').slice(Math.max(0,num(args[1])-1),Math.max(0,num(args[1])-1)+Math.max(0,num(args[2]))); case 'LEN': return String(args[0]??'').length;
      case 'TODAY': return new Date().toLocaleDateString('uk-UA'); case 'NOW': return new Date().toLocaleString('uk-UA');
      case 'MATCH': { const vals=flatten(args[1]),i=vals.findIndex(v=>v==args[0]); return i<0?'#N/A':i+1; }
      case 'INDEX': { const vals=args[0], row=Math.max(1,num(args[1])), col=Math.max(1,num(args[2])); return Array.isArray(vals[0])?vals[row-1]?.[col-1]??'#REF!':flatten(vals)[row-1]??'#REF!'; }
      case 'VLOOKUP': case 'HLOOKUP': case 'XLOOKUP': { const table=args[1], needle=args[0]; if(name==='XLOOKUP'){const i=flatten(args[1]).findIndex(v=>v==needle);return i<0?(args[3]??'#N/A'):flatten(args[2])[i]??'#N/A';} const matrix=Array.isArray(table?.[0])?table:[table], vertical=name==='VLOOKUP';if(vertical){const idx=matrix.findIndex(row=>row[0]==needle);return idx<0?'#N/A':matrix[idx]?.[Math.max(0,num(args[2])-1)]??'#REF!';}const idx=(matrix[0]||[]).findIndex(v=>v==needle);return idx<0?'#N/A':matrix[Math.max(0,num(args[2])-1)]?.[idx]??'#REF!'; }
      case 'IFERROR': try { if(typeof args[0]==='string'&&args[0].startsWith('#')) return args[1]??''; return args[0]; } catch { return args[1]??''; }
      default: throw Error('Невідома функція '+name);
    }
  }
  function primary() {
    const x=tokens[p++]; if(x===undefined)throw Error('Не завершена формула');
    if(x==='('){const v=expr(0);if(tokens[p++]!==')')throw Error('Очікується )');return v;}
    if(x==='+'||x==='-')return (x==='-'?-1:1)*num(primary()); if(x[0]==='"')return x.slice(1,-1).replace(/""/g,'"');
    if(/^\d/.test(x))return Number(x); if(/^TRUE$/i.test(x))return true;if(/^FALSE$/i.test(x))return false;
    if(cellPattern.test(x)||x.includes('!')){ if(tokens[p]===':'){p++;return range(x,tokens[p++]);} return readCell(x); }
    if(/^[A-Z_][A-Z_0-9]*$/i.test(x)&&tokens[p]==='('){p++;const args=[];while(p<tokens.length&&tokens[p]!==')'){if(tokens[p]===','){p++;continue;}let v=expr(0);if(tokens[p]===':'){p++;const end=tokens[p++];v=range(String(v),end);}args.push(v);if(tokens[p]!==',')break;p++;}if(tokens[p++]!==')')throw Error('Очікується )');return call(x.toUpperCase(),args);}
    throw Error('Невідоме ім’я '+x);
  }
  function expr(min) { let left=primary(); while(p<tokens.length){const op=tokens[p],q=precedence[op];if(q===undefined||q<min)break;p++;const right=expr(q+(op==='^'?0:1));switch(op){case'=':left=left==right;break;case'<>':left=left!=right;break;case'<':left=left<right;break;case'>':left=left>right;break;case'<=':left=left<=right;break;case'>=':left=left>=right;break;case'&':left=String(left)+String(right);break;case'+':left=num(left)+num(right);break;case'-':left=num(left)-num(right);break;case'*':left=num(left)*num(right);break;case'/':left=num(right)===0?'#DIV/0!':num(left)/num(right);break;case'%':left=num(right)===0?'#DIV/0!':num(left)%num(right);break;case'^':left=num(left)**num(right);}}return left; }
  const result=expr(0); if(p<tokens.length)throw Error('Зайвий оператор'); return result;
};
