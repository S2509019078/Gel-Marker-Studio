const fs=require('node:fs'),babel=require('@babel/core'),preset=require('@babel/preset-env'),acorn=require('acorn');
const read=p=>fs.readFileSync(p,'utf8');
function check(file,code){
  if (/<\/script/i.test(code)) throw Error(file+': unsafe closing tag');
  acorn.parse(code,{ecmaVersion:5,sourceType:'script'});
  console.log(file,Buffer.byteLength(code),'ES5 verified');
}
const poly=read('node_modules/core-js-bundle/minified.js').replace(/^\/\/# sourceMappingURL=.*$/mg,'');
check('poly',poly);
fs.writeFileSync('out-poly.js',poly);
for(const file of process.argv.slice(2)){
 const options={sourceType:'script',babelrc:false,configFile:false,comments:false,compact:true,sourceMaps:false,
   presets:[[preset,{targets:{ie:'10'},modules:false,useBuiltIns:false,ignoreBrowserslistConfig:true}]]};
 const code=babel.transformSync(read(file+'.js'),options).code;
 check(file,code);
 fs.writeFileSync('out-'+file+'.js',code);
}
