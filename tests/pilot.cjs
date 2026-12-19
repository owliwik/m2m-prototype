/* eslint-disable @typescript-eslint/no-require-imports */
const ts = require('typescript'), assert = require('node:assert/strict')
const test = require('node:test'), fs = require('node:fs')
function load(path, mocks) {
  const src = ts.transpile(fs.readFileSync(path,'utf8'), {module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true,jsx:ts.JsxEmit.ReactJSX},path)
  const out = {}
  Function('exports','require',src)(out, id=>mocks[id]??require(id))
  return out
}
for(const resend of [false,true]) for(const paused of [true,false,null]){
  test('resend='+resend+' paused='+paused,async()=>{
    const sent=[]
    const admin={from(table){
      const q={select:()=>q,eq:()=>q,update:()=>q,maybeSingle:()=>({data:{id:'q',question:'test',status:resend?'approved':'pending'}}),
        then(resolve){assert.equal(table,'request_ambassadors');resolve({data:[{ambassador_id:'a',ambassador:{questions_paused:paused,user:{email:'a@example.invalid',name:'A'}}}]})}}
      return q
    }}
    const api=load('app/api/requests/[id]/approve/route.ts',{
      '@/app/lib/serverSupabase':{admin,requireAdmin:()=>({user:{}})},
      '@/app/lib/email':{escapeHtml:String,sendEmail:async m=>{sent.push(m.to);return {ok:true}}}
    })
    const res=await api.POST({json:async()=>({resend}),nextUrl:{origin:'https://example.invalid'}},{params:{id:'q'}})
    assert.equal(res.status,200)
    assert.deepEqual(sent,paused===false?['a@example.invalid']:[])
    assert.equal((await res.json()).email.skipped,paused===false?0:1)
  })
}
test('school signup',()=>{
 const valid=load('app/(auth)/_shared.tsx',{}).emailLooksValid
 assert.ok(valid('Test@BHSFIC.com'))
 assert.ok(!valid('test@example.invalid'))
})
test('no SMTP configuration',async()=>{
 for(const k of ['SMTP_PASS','SMTP_USER','SMTP_HOST']) delete process.env[k]
 const result=await load('app/lib/email.ts',{}).sendEmail({to:'x@example.invalid',subject:'test',html:'test'})
 assert.equal(result.ok,false)
})
test('offline MIME delivery and rejection', async () => {
  const mail = require('nodemailer')
  const transport = mail.createTransport({streamTransport:true,buffer:true})
  let message
  Object.assign(process.env,{SMTP_HOST:'example.invalid',SMTP_USER:'sender@example.invalid',SMTP_PASS:'dummy',EMAIL_FROM:'sender@example.invalid'})
  const {sendEmail} = load('app/lib/email.ts',{nodemailer:{createTransport:()=>({
    async sendMail(opts) {
      if(opts.to.includes('reject@example.invalid')) throw Error('rejected')
      message = await transport.sendMail(opts)
      return message
    }
  })}})
  const opts={to:'a@example.invalid',subject:'M2M',html:'<p>测试</p>'}
  assert.ok((await sendEmail(opts)).ok)
  assert.deepEqual(message.envelope.to,[opts.to])
  assert.match(message.message.toString(),/multipart\/alternative/)
  assert.equal((await sendEmail({...opts,to:'reject@example.invalid'})).ok,false)
})
