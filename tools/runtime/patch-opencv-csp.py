"""Replace dynamic JavaScript assembly in the exact pinned OpenCV.js glue.

The underlying embedded WASM is unchanged. Static closure equivalents are
adapted from the ordinary DYNAMIC_EXECUTION=0 path documented in Emscripten
2.0.10 src/embind/{embind,emval}.js (MIT / University of Illinois/NCSA).
This is not a recompilation of the OpenCV C++ sources or a change to the WASM.
The exact input SHA and unique structural anchors prevent silent drift.
"""
import hashlib
from pathlib import Path
import sys
import re

CV_SHA = '19b46167b59efbef9cc3836264b0b657110833e4b1df84282004b8b3141c048d'

def patch(original: bytes) -> bytes:
    if hashlib.sha256(original).hexdigest() != CV_SHA:
        raise ValueError('Unrecognized OpenCV glue; refusing to alter it')
    code = original.decode('utf-8')
    # These delimiters are exact to the locked @techstark/opencv-js 4.10.0-release.1 file.
    # Static closures retain the original binding conversions, original destructor
    # handling, original C++ invoker and target pointer, and function arity.
    def swap(a,b,body):
        nonlocal code
        if code.count(a) != 1 or code.count(b) != 1 or code.index(a) >= code.index(b):
            raise ValueError('Unexpected OpenCV glue function boundaries: '+a)
        i=code.index(a); j=code.index(b,i)
        code=code[:i]+body+code[j:]

    swap('function createNamedFunction(name,body)', 'function extendError(', '''
function createNamedFunction(name,body) {
  var fn=function() {"use strict";return body.apply(this,arguments)};
  Object.defineProperty(fn,"name",{value:makeLegalFunctionName(name)});
  return fn;
}
''')
    swap('function makeDynCaller(dynCall)', 'var fp;if(Module["FUNCTION_TABLE_"+signature]', '''
function makeDynCaller(dynCall) {
  var arity=signature.length-1;
  var fn=function(){
    var args=[rawFunction];
    for(var i=0;i<arity;++i) args.push(arguments[i]);
    return dynCall.apply(null,args);
  };
  Object.defineProperties(fn,{name:{value:"dynCall_"+signature+"_"+rawFunction},length:{value:arity}});
  return fn;
}
''')
    swap('function craftInvokerFunction(humanName,argTypes,classType,cppInvokerFunc,cppTargetFunc)', 'function heap32VectorToArray(', '''
function craftInvokerFunction(humanName,argTypes,classType,cppInvokerFunc,cppTargetFunc){
  var argCount=argTypes.length;
  if(argCount<2) throwBindingError("argTypes array size mismatch! Must at least get return value and 'this' types!");
  var isClassMethodFunc=argTypes[1]!==null&&classType!==null;
  var needsDestructorStack=false;
  for(var i=1;i<argCount;++i){
    if(argTypes[i]!==null&&argTypes[i].destructorFunction===undefined){needsDestructorStack=true;break}
  }
  var returns=argTypes[0].name!=="void";
  var expectedArgCount=argCount-2;
  var fn=function(){
    if(arguments.length!==expectedArgCount){
      throwBindingError("function "+humanName+" called with "+arguments.length+" arguments, expected "+expectedArgCount+" args!");
    }
    var destructors=needsDestructorStack?[]:null;
    var thisWired;
    var argsWired=new Array(expectedArgCount);
    var invokerArgs=[cppTargetFunc];
    if(isClassMethodFunc){
      thisWired=argTypes[1].toWireType(destructors,this);
      invokerArgs.push(thisWired);
    }
    for(var i=0;i<expectedArgCount;++i){
      argsWired[i]=argTypes[i+2].toWireType(destructors,arguments[i]);
      invokerArgs.push(argsWired[i]);
    }
    var rv=cppInvokerFunc.apply(null,invokerArgs);
    if(needsDestructorStack){
      runDestructors(destructors);
    }else{
      for(var i=isClassMethodFunc?1:2;i<argCount;++i){
        // The original generated code called a local destructor function,
        // not a method on the type converter; preserve that invocation.
        var dtor=argTypes[i].destructorFunction;
        if(dtor!==null)dtor(i===1?thisWired:argsWired[i-2]);
      }
    }
    if(returns) return argTypes[0].fromWireType(rv);
  };
  Object.defineProperties(fn,{name:{value:makeLegalFunctionName(humanName)},length:{value:expectedArgCount}});
  return fn;
}
''')
    swap('function __emval_get_method_caller(argCount,argTypes)', 'function __emval_get_property(', '''
function __emval_get_method_caller(argCount,argTypes){
  var types=__emval_lookupTypes(argCount,argTypes),retType=types[0];
  var invokerFunction=function(handle,name,destructors,args){
    var values=new Array(argCount-1),offset=0;
    for(var i=0;i<argCount-1;++i){
      values[i]=types[i+1].readValueFromPointer(args+offset);
      offset+=types[i+1].argPackAdvance;
    }
    var rv=handle[name].apply(handle,values);
    for(var i=0;i<argCount-1;++i){
      if(types[i+1].deleteObject)types[i+1].deleteObject(values[i]);
    }
    if(!retType.isVoid)return retType.toWireType(destructors,rv);
  };
  return __emval_addMethodCaller(invokerFunction);
}
''')
    anchor='var dummy=createNamedFunction(constructor.name||"unknownFunctionName",function(){})'
    if code.count(anchor)!=1: raise ValueError('Unexpected OpenCV constructor helper')
    code=code.replace(anchor,'if(constructor===Function)throw new Error("Dynamic JavaScript execution disabled");'+anchor)
    if re.search(r'\b(?:new\s+Function\b|new_\(Function\b|eval\s*\(|Function\.(?:apply|call))',code):
        raise ValueError('Unexpected remaining dynamic JavaScript assembly')
    # The packaged WASM is embedded; take Emscripten's existing direct
    # data-URI decoder path, rather than trying a browser fetch and falling back.
    anchor='function getBinaryPromise(){if(!wasmBinary&&(ENVIRONMENT_IS_WEB||ENVIRONMENT_IS_WORKER)&&typeof fetch==="function")'
    if code.count(anchor)!=1: raise ValueError('Unexpected embedded WASM loader')
    code=code.replace(anchor,anchor[:-1]+'&&!isDataURI(wasmBinaryFile))')
    # No bytes of embedded native module were changed.
    prefix='var wasmBinaryFile="data:application/octet-stream;base64,'
    def native(s):
        if s.count(prefix)!=1:raise ValueError('Unexpected embedded WASM')
        return s.split(prefix,1)[1].split('"',1)[0]
    if native(code)!=native(original.decode('utf-8')):
        raise ValueError('Patched OpenCV native binary changed')
    return code.encode('utf-8')

if __name__=='__main__':
    p=Path(sys.argv[1])
    updated=patch(p.read_bytes())
    p.write_bytes(updated)
    print('Verified pinned OpenCV glue and disabled dynamic JavaScript assembly:',hashlib.sha256(updated).hexdigest())
