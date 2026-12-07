// Explicit loopback-only review server. Never included in normal dev/build output.
import { createServer, mergeConfig } from 'vite';
import { fileURLToPath } from 'node:url';
import { DEFAULT_SETTINGS } from '@cloudgatedevs/cloudgate-client-react/platform';
import config from '../vite.config.js';

export async function startDemo(port = 4183) {
  const root = fileURLToPath(new URL('..', import.meta.url));
  const origin = `http://127.0.0.1:${port}`;
  const webAppId = '12345678-1234-1234-1234-123456789abc';
  const revision = '00000000-0000-0000-0000-000000000000';
  const permissions = ['backoffice.access','backoffice.users.view','backoffice.roles.view','backoffice.media.view','backoffice.notifications.view'];
  const values = { ...DEFAULT_SETTINGS, app_name: 'Relay', app_tagline: 'Good work, together.', theme_mode: 'light', theme_primary: '#234d3d', enable_public_website: 'true', require_public_website_login: 'false' };
  const items = [
    { id:'RQ-1048', title:'A fresh direction for our studio',description:'Explore a new identity and a clearer way to tell our story. Start with the discovery notes and agree the next milestones.',status:'active',customer:'Alex Morgan',owner:2 },
    { id:'RQ-1042', title:'Getting our next project started',description:'Review the project brief and prepare a first meeting.',status:'new',customer:'Alex Morgan',owner:2 },
    { id:'RQ-1031', title:'The finishing touches',description:'Final review and handover of the agreed work.',status:'complete',customer:'Alex Morgan',owner:2 },
    { id:'RQ-1049', title:'A new space for the team',description:'An example belonging to another customer. Customer accounts cannot read this request.',status:'new',customer:'Jamie Lee',owner:3 },
  ];
  const env = { VITE_IDP_BASE_URL: `${origin}/__demo/auth`, VITE_IDP_API_URL:`${origin}/__demo`, VITE_IDP_TENANCY_NAME:'demo', VITE_IDP_RETURN_URL:`${origin}/account`, VITE_CLOUDGATE_WEB_APP_ID:webAppId, VITE_CLOUDGATE_API_ENV:'sbx', VITE_CLOUDGATE_API_URL:`${origin}/__demo`, VITE_CLOUDGATE_API_PROJECT:'', VITE_CLOUDGATE_MEDIA_FOLDER:'', VITE_BUSINESS_MODULES:'people,media,notifications', VITE_BUSINESS_REQUESTS_LIST_ACTION:'/starter/requests', VITE_BUSINESS_REQUESTS_CREATE_ACTION:'/starter/requests', VITE_API_KEY:'', VITE_API_SECRET:'' };
  const calls = [];
  const plugin = {
    name:'business-app-local-demo',
    transformIndexHtml() {
      return [{tag:'script',injectTo:'head-prepend',children:`{
        const requested = new URL(location.href).searchParams.get('demoRole');
        if (['guest','customer','admin'].includes(requested)) localStorage.setItem('business-demo-role',requested);
        const role = localStorage.getItem('business-demo-role') || 'guest';
        if (role === 'guest') localStorage.removeItem('idp_access_token');
        else localStorage.setItem('idp_access_token','e30.'+btoa(JSON.stringify({sub:role==='admin'?'1':'2',role,exp:Math.floor(Date.now()/1000)+3600})).replaceAll('=','')+'.demo');
      }`}, {tag:'div',injectTo:'body-prepend',attrs:{style:'padding:8px 16px;background:#eef4ef;color:#234d3d;font:12px system-ui;text-align:center;'},children:'LOCAL PREVIEW · Sample data only · <a href="/?demoRole=guest">Visitor</a> · <a href="/account?demoRole=customer">Customer</a> · <a href="/admin?demoRole=admin">Management</a>'}];
    },
    configureServer(server) {
      server.middlewares.use(async (request,response,next) => {
        const url = new URL(request.url,origin), route = url.pathname.replace(/^\/__demo/,'');
        const reply = (data,status=200) => {response.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});response.end(JSON.stringify(data));};
        if(url.pathname==='/cg-analytics.json') return reply({webAppId,isProduction:false});
        if(!url.pathname.startsWith('/__demo/')) return next();
        const token=request.headers.authorization?.replace(/^Bearer /,'');
        let role='guest';try{role=JSON.parse(Buffer.from(token.split('.')[1],'base64url')).role;}catch{}
        calls.push({route,role,method:request.method});
        if(route.startsWith('/auth/')) {
          let target;try{target=new URL(url.searchParams.get('returnUrl')||'/account',origin);}catch{target=new URL('/account',origin);}
          if(target.origin!==origin) target=new URL('/account',origin);
          target.searchParams.set('demoRole',target.pathname.startsWith('/admin')?'admin':'customer');
          response.writeHead(302,{Location:target.pathname+target.search});return response.end();
        }
        if(route==='/api/idp/demo/website') return reply({values,revision,allowSelfRegistration:false});
        if(role==='guest') return reply({message:'Sign in required'},401);
        if(route.endsWith('/profile')) return reply({id:role==='admin'?1:2,name:'Alex',surname:'Morgan',email:'alex@example.invalid',isEmailConfirmed:true,role:role==='admin'?'Admin':'Customer',rolePermissions:role==='admin'?permissions.map(key=>({key,value:'true'})):[]});
        if(route.endsWith('/Logout')) return reply({});
        if(route.endsWith('/starter/requests')) {
          if(request.method==='GET') return reply({items:role==='admin'?items:items.filter(item=>item.owner===2)});
          if(request.method==='POST') {
            const chunks=[];let size=0;for await(const chunk of request){size+=chunk.length;if(size>16384)return reply({message:'Too large'},413);chunks.push(chunk);}
            let input;try{input=JSON.parse(Buffer.concat(chunks).toString());}catch{return reply({message:'Invalid JSON'},400);}
            if(!input.title?.trim()||!input.description?.trim()) return reply({message:'Title and details required'},400);
            const item={id:`RQ-${1050+items.length}`,title:input.title.trim(),description:input.description.trim(),status:'new',customer:'Alex Morgan',owner:2};items.unshift(item);return reply(item);
          }
        }
        if(route.includes('/admin/') && role!=='admin') return reply({message:'Management permission required'},403);
        if(route.includes('/appearance/')) return reply({values,revision});
        if(route.endsWith('/users/list')) return reply({items:[],totalCount:0});
        if(route.endsWith('/roles/list')) return reply({items:[],totalCount:0});
        if(route.endsWith('/unread-count')) return reply({result:{unreadCount:0}});
        if(route.includes('/notifications/')) return reply({result:{items:[],totalCount:0}});
        if(route.endsWith('/files')) return reply({items:[],total:0});
        if(route.endsWith('/sdk-status')) return reply({updateAvailable:false});
        if(route.endsWith('/wallet/status')) return reply({linked:false});
        return reply({message:'This action is not available in the local preview.'},403);
      });
    },
  };
  const server=await createServer(mergeConfig(config({mode:'development'}),{root,configFile:false,envFile:false,plugins:[plugin],define:Object.fromEntries(Object.entries(env).map(([key,value])=>[`import.meta.env.${key}`,JSON.stringify(value)])),server:{host:'127.0.0.1',port,strictPort:true}}));
  await server.listen();return {server,origin,calls};
}
if(process.argv[1] && fileURLToPath(import.meta.url)===process.argv[1]) {
  const {server,origin}=await startDemo();console.log(`Business App review: ${origin} (isolated sample data)`);
  for(const signal of ['SIGINT','SIGTERM'])process.once(signal,async()=>{await server.close();process.exit(0);});
}
