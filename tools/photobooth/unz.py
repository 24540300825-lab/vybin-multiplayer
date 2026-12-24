import ctypes,sys
z=ctypes.CDLL('libzstd.so.1')
z.ZSTD_createDStream.restype=ctypes.c_void_p
z.ZSTD_decompressStream.restype=ctypes.c_size_t
z.ZSTD_decompressStream.argtypes=[ctypes.c_void_p,ctypes.c_void_p,ctypes.c_void_p]
z.ZSTD_isError.argtypes=[ctypes.c_size_t]
class Buf(ctypes.Structure): _fields_=[('src',ctypes.c_void_p),('size',ctypes.c_size_t),('pos',ctypes.c_size_t)]
ds=z.ZSTD_createDStream(); z.ZSTD_initDStream(ctypes.c_void_p(ds))
data=open(sys.argv[1],'rb').read(); src=ctypes.create_string_buffer(data,len(data))
inb=Buf(ctypes.cast(src,ctypes.c_void_p),len(data),0)
out=open(sys.argv[2],'wb'); N=1<<22; ob=ctypes.create_string_buffer(N)
while inb.pos<inb.size:
  o=Buf(ctypes.cast(ob,ctypes.c_void_p),N,0)
  r=z.ZSTD_decompressStream(ctypes.c_void_p(ds),ctypes.byref(o),ctypes.byref(inb))
  if z.ZSTD_isError(r): raise SystemExit('err')
  out.write(ob.raw[:o.pos])
out.close()
