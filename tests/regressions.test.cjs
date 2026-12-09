const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const assert=require('node:assert/strict');
const {test}=require('node:test');
const {URL,URLSearchParams}=require('node:url');
const root=path.resolve(__dirname,'..');
const main=fs.readFileSync(path.join(root,'electron','main.cjs'),'utf8');
const app=fs.readFileSync(path.join(root,'src','ui','App.tsx'),'utf8');
const types=fs.readFileSync(path.join(root,'src','vite-env.d.ts'),'utf8');
const pkg=JSON.parse(fs.readFileSync(path.join(root,'package.json'),'utf8'));
const readme=fs.readFileSync(path.join(root,'README.md'),'utf8');

function section(src,a,b){
  const start=src.indexOf(a), end=src.indexOf(b,start+a.length);
  assert.ok(start>=0&&end>start,'missing code section: '+a);
  return src.slice(start,end);
}
function paginationHelpers(mock){
  const start=main.indexOf('async function fetchUserBadgeCount(userId) {');
  const end=main.indexOf('async function getAccountStats(payload = {}) {',start);
  assert.ok(start>=0&&end>start,'pagination helpers missing');
  const context={URL,URLSearchParams,encodeURIComponent,requestRobloxWithPublicFallback:(...args)=>mock(...args)};
  vm.createContext(context);
  vm.runInContext(main.slice(start,end)+'\nglobalThis.helpers={fetchUserBadgeCount,fetchUserCollectibles};',context);
  return context.helpers;
}

test('badge pagination aggregates distinct IDs across pages',async()=>{
  let calls=0;
  const h=paginationHelpers(async url=>{
    calls++;
    const cursor=new URL(url).searchParams.get('cursor')||'';
    return cursor
      ? {data:[{id:'b2'},{id:'b3'}],nextPageCursor:null}
      : {data:[{id:'b1'},{id:'b2'}],nextPageCursor:'page-2'};
  });
  const result=await h.fetchUserBadgeCount('12345');
  assert.deepEqual(JSON.parse(JSON.stringify(result)),{count:3,complete:true});
  assert.equal(calls,2);
});

test('badge pagination stops on repeated cursor',async()=>{
  let calls=0;
  const h=paginationHelpers(async url=>{
    calls++;
    const cursor=new URL(url).searchParams.get('cursor')||'';
    return cursor
      ? {data:[{id:'b2'}],nextPageCursor:'same'}
      : {data:[{id:'b1'}],nextPageCursor:'same'};
  });
  const result=await h.fetchUserBadgeCount('12345');
  assert.deepEqual(JSON.parse(JSON.stringify(result)),{count:2,complete:false});
  assert.equal(calls,2);
});

test('collectibles paginate, deduplicate and retain partial results on later API failure',async()=>{
  let calls=0;
  const h=paginationHelpers(async url=>{
    calls++;
    const cursor=new URL(url).searchParams.get('cursor')||'';
    return cursor
      ? {data:[{assetId:20},{assetId:30}],nextPageCursor:null}
      : {data:[{assetId:10},{assetId:20}],nextPageCursor:'page-2'};
  });
  const full=await h.fetchUserCollectibles('12345');
  assert.equal(full.data.length,3);
  assert.equal(full.complete,true);
  assert.equal(calls,2);

  calls=0;
  const partialHelpers=paginationHelpers(async url=>{
    calls++;
    if(!(new URL(url).searchParams.get('cursor')||'')) {
      return {data:[{assetId:10}],nextPageCursor:'page-2'};
    }
    throw new Error('test API error');
  });
  const partial=await partialHelpers.fetchUserCollectibles('12345');
  assert.equal(partial.data.length,1);
  assert.equal(partial.complete,false);
  assert.equal(calls,2);
});

test('writeJson succeeds and cleans temporary files on write/rename errors',()=>{
  const start=main.indexOf('function writeJson(file, value) {');
  const end=main.indexOf('// ============================================================================\n// Multi-Account Vault',start);
  assert.ok(start>=0&&end>start,'writeJson helper missing');
  const source=main.slice(start,end);
  const makeFs=mode=>{
    const calls=[];
    return {
      calls,
      mkdirSync:(...a)=>calls.push(['mkdir',...a]),
      writeFileSync:(...a)=>{calls.push(['write',...a]);if(mode==='write')throw Error('disk full');},
      renameSync:(...a)=>{calls.push(['rename',...a]);if(mode==='rename')throw Error('rename failed');},
      unlinkSync:(...a)=>calls.push(['unlink',...a])
    };
  };
  const load=mockFs=>{
    const context={fs:mockFs,path:{dirname:()=>'.'},process:{pid:1},Date};
    vm.createContext(context);
    vm.runInContext(source+'\nglobalThis.writer=writeJson;',context);
    return context.writer;
  };
  let mock=makeFs('ok');
  assert.equal(load(mock)('settings.json',{x:1}),true);
  assert.equal(mock.calls.some(c=>c[0]==='unlink'),false);
  mock=makeFs('write');
  assert.equal(load(mock)('settings.json',{x:1}),false);
  assert.equal(mock.calls.filter(c=>c[0]==='unlink').length,1);
  mock=makeFs('rename');
  assert.equal(load(mock)('settings.json',{x:1}),false);
  assert.equal(mock.calls.filter(c=>c[0]==='unlink').length,1);
});

test('group joining uses official API only and hidden group fallback is removed',()=>{
  const join=section(main,'async function joinGroup(groupId) {','async function leaveGroup(groupId)');
  assert.ok(join.includes('authenticatedApiRequest('));
  assert.ok(join.includes('throw new Error('));
  assert.ok(!join.includes('joinOrLeaveGroupViaHiddenWindow('));
  assert.ok(!main.includes('async function joinOrLeaveGroupViaHiddenWindow('));
});

test('selected launch account receives its own recent-game history',()=>{
  assert.ok(main.includes('saveRecentGame(launchAccountUserId, resolvedGame)'));
  assert.ok(!main.includes('saveRecentGame(activeUserId, resolvedGame)'));
});

test('home stream is account/partition scoped and non-recursive',()=>{
  const home=section(main,'async function getHomeData() {','// ============================================================================');
  const sender=section(home,'const homePartition =','// Stage 1:');
  assert.ok(sender.includes('sendHomePartial({ userId: uid, ...chunk })'));
  assert.ok(sender.includes('currentAuthUserId'));
  assert.ok(sender.includes('getActivePartition()'));
  assert.ok(!sender.includes('sendPartialForUser({'));
  assert.equal(home.split('sendPartialForUser(').length-1,7);
  assert.ok(app.includes('const authRequestId = ++homeRefreshRequestRef.current;'));
  assert.ok(app.includes('requestId !== homeRefreshRequestRef.current'));
});

test('game and server requests are guarded against stale responses',()=>{
  assert.ok(app.includes('const gameDetailsRequestRef = useRef(0)'));
  assert.ok(app.includes('requestId !== gameDetailsRequestRef.current'));
  assert.ok(app.includes('requestId === gameDetailsRequestRef.current'));
});

test('main-window navigation is restricted to local app entry points',()=>{
  const nav=section(main,"mainWindow.webContents.on('will-navigate'","mainWindow.on('close'");
  assert.ok(nav.includes("target.protocol === 'file:'"));
  assert.ok(nav.includes("target.port === '5173'"));
  assert.ok(!nav.includes("url.startsWith('file://')"));
  assert.ok(!nav.includes("url.startsWith('data:')"));
});

test('statistics show partial/unavailable data instead of fabricated badge counts',()=>{
  assert.ok(main.includes('badgesCountComplete'));
  assert.ok(main.includes('collectiblesComplete'));
  assert.ok(!main.includes('badgesCount: 25'));
  assert.ok(app.includes('stats.badgesCountComplete ?'));
  assert.ok(app.includes('stats.collectiblesComplete ?'));
  assert.ok(app.includes('RAP частичный'));
  assert.ok(types.includes('userId?: string'));
});

test('authentication ticket uses the selected account session and refreshes CSRF',async()=>{
  const ticketSource=section(
    main,
    'async function getAuthenticationTicket(',
    '// ============================================================================\n// Last Joined Server Persistence'
  );
  const calls=[];
  const csrfUpdates=[];
  const response=(status,headers={},data=null)=>({
    status,
    ok:status>=200&&status<300,
    headers:{get:name=>headers[String(name).toLowerCase()]??null},
    json:async()=>data
  });
  const session={
    cookies:{
      get:async filter=>{
        assert.equal(filter.name,'.ROBLOSECURITY');
        return [{name:'.ROBLOSECURITY',value:'mock-session-cookie',domain:'.roblox.com'}];
      }
    },
    fetch:async()=>{
      throw new Error('Electron Session.fetch should only be used as a fallback');
    }
  };
  const context={
    getAuthSession:part=>{
      assert.equal(part,'persist:account-123');
      return session;
    },
    getActivePartition:()=> 'persist:account-default',
    getCachedCsrfToken:()=> '',
    setCachedCsrfToken:(part,token)=>csrfUpdates.push({part,token}),
    CHROME_USER_AGENT:'test-user-agent',
    AbortSignal:{timeout:()=>undefined},
    fetch:async(url,options)=>{
      calls.push({url,options});
      if(url==='https://users.roblox.com/v1/users/authenticated'){
        return response(200,{}, {id:'12345'});
      }
      if(url==='https://auth.roblox.com/v1/authentication-ticket/'){
        const count=calls.filter(call=>call.url===url).length;
        return count===1
          ? response(403,{'x-csrf-token':'fresh-csrf'})
          : response(200,{'rbx-authentication-ticket':'mock-launch-ticket'});
      }
      throw new Error('Unexpected mocked URL');
    }
  };
  vm.createContext(context);
  vm.runInContext(ticketSource+'\nglobalThis.testGetTicket=getAuthenticationTicket;',context);
  const ticket=await context.testGetTicket('98765','persist:account-123','12345');
  assert.equal(ticket,'mock-launch-ticket');
  const ticketCalls=calls.filter(call=>call.url==='https://auth.roblox.com/v1/authentication-ticket/');
  assert.equal(ticketCalls.length,2);
  assert.equal(ticketCalls[0].options.headers.Cookie,'.ROBLOSECURITY=mock-session-cookie');
  assert.equal(ticketCalls[1].options.headers['X-CSRF-TOKEN'],'fresh-csrf');
  assert.deepEqual(csrfUpdates,[{part:'persist:account-123',token:'fresh-csrf'}]);
  assert.ok(calls.some(call=>call.url==='https://users.roblox.com/v1/users/authenticated'));
  assert.ok(main.includes('getAuthenticationTicket(cleanPlaceId || \'4924922222\', targetPartition, launchAccountUserId)'));
});

test('authentication ticket refuses a session that belongs to another selected account',async()=>{
  const ticketSource=section(
    main,
    'async function getAuthenticationTicket(',
    '// ============================================================================\n// Last Joined Server Persistence'
  );
  const session={
    cookies:{get:async()=>[{name:'.ROBLOSECURITY',value:'mock-session-cookie',domain:'.roblox.com'}]},
    fetch:async()=>({
      status:200,
      ok:true,
      headers:{get:()=>null},
      json:async()=>({id:'99999'})
    })
  };
  const context={
    getAuthSession:()=>session,
    getActivePartition:()=> 'persist:account-default',
    getCachedCsrfToken:()=> '',
    setCachedCsrfToken:()=>{},
    CHROME_USER_AGENT:'test-user-agent',
    AbortSignal:{timeout:()=>undefined},
    fetch:async()=>{throw new Error('Global fetch must not be used');}
  };
  vm.createContext(context);
  vm.runInContext(ticketSource+'\nglobalThis.testGetTicket=getAuthenticationTicket;',context);
  await assert.rejects(
    context.testGetTicket('98765','persist:account-123','12345'),
    /не совпадает с выбранным аккаунтом/
  );
});

test('SmartImage resolves cached image loading state',()=>{
  const image=section(app,'function SmartImage({','function InlineLoadingIndicator');
  assert.ok(image.includes('image?.complete && image.naturalWidth > 0'));
  assert.ok(image.includes('loadedSrc === currentSrc'));
  assert.ok(!image.includes('setLoaded(false)'));
});

test('packaging excludes .bak files and README matches package version',()=>{
  assert.ok(pkg.build.files.includes('!electron/**/*.bak'));
  assert.equal(pkg.version,'1.0.0');
  assert.match(readme,/v1\.0\.0/);
});
