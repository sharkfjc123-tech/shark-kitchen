(() => {
  const current=document.querySelector('meta[name="menu-version"]').content
  const url=new URL(location.href)
  const requested=url.searchParams.get('menu')
  if(requested===current){
    url.searchParams.delete('menu')
    try {history.replaceState(history.state,'',url.href)} catch {}
  }
  let checking=false
  async function check(){
    if (checking || document.hidden || document.querySelector('dialog[open]')) return
    checking=true
    try{
      const res=await fetch('./revision.json?check='+Date.now(),{cache:'no-store',credentials:'omit',redirect:'error'})
      if(!res.ok)return
      const {version}=await res.json()
      if(!/^[a-f0-9]{32}$/.test(version) || version===current || requested===version || document.querySelector('dialog[open]'))return
      const key='menu:reload:'+location.pathname
      try {
        if(Date.now()-Number(sessionStorage.getItem(key)||0)<7000)return
        sessionStorage.setItem(key,String(Date.now()))
      } catch {if(requested)return}
      url.searchParams.set('menu',version)
      location.replace(url.href)
    } catch {} finally {checking=false}
  }
  addEventListener('pageshow',check)
  document.addEventListener('visibilitychange',check)
  addEventListener('online',check)
})()
