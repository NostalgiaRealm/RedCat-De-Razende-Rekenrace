// Ghidra post-script: Watcom calling conventions from signatures.py, then the C of every function.
// args: signatures.txt out.c
import ghidra.app.decompiler.*;
import ghidra.app.script.GhidraScript;
import ghidra.program.database.SpecExtension;
import ghidra.program.model.address.*;
import ghidra.program.model.listing.*;
import ghidra.program.model.symbol.*;
import ghidra.program.model.data.*;
import java.io.*; import java.nio.file.*; import java.util.*;
public class DecompileWatcom extends GhidraScript {
  String proto(String name,boolean regs){ return "<prototype name=\""+name+"\" extrapop=\"unknown\" stackshift=\"4\"><input>"
     +(regs?"<pentry minsize=\"1\" maxsize=\"4\"><register name=\"EAX\"/></pentry><pentry minsize=\"1\" maxsize=\"4\"><register name=\"EDX\"/></pentry><pentry minsize=\"1\" maxsize=\"4\"><register name=\"EBX\"/></pentry><pentry minsize=\"1\" maxsize=\"4\"><register name=\"ECX\"/></pentry>":"")
     +"<pentry minsize=\"1\" maxsize=\"500\" align=\"4\"><addr offset=\"4\" space=\"stack\"/></pentry></input>"
     +"<output><pentry minsize=\"4\" maxsize=\"10\" metatype=\"float\" extension=\"float\"><register name=\"ST0\"/></pentry><pentry minsize=\"1\" maxsize=\"4\"><register name=\"EAX\"/></pentry></output>"
     +"<unaffected><varnode space=\"ram\" offset=\"0\" size=\"4\"/><register name=\"ESP\"/><register name=\"EBP\"/><register name=\"ESI\"/><register name=\"EDI\"/><register name=\"EBX\"/><register name=\"ECX\"/><register name=\"EDX\"/></unaffected>"
     +"<killedbycall><register name=\"EAX\"/><register name=\"ST0\"/><register name=\"ST1\"/></killedbycall></prototype>"; }
  public void run() throws Exception {
    String[] a=getScriptArgs(); Listing L=currentProgram.getListing();
    SpecExtension x=new SpecExtension(currentProgram);
    x.addReplaceCompilerSpecExtension(proto("__watcall",true),monitor); x.addReplaceCompilerSpecExtension(proto("__stackcall",false),monitor);
    DataType u=new Undefined4DataType(), n=IntegerDataType.dataType;
    for(String s:Files.readAllLines(Paths.get(a[0]))){ String[] f=s.split(" "); Address at=toAddr(Long.decode(f[0]));
      Function fn=L.getFunctionAt(at);
      if(fn==null){ if(L.getFunctionContaining(at)!=null&&f[1].startsWith("f_")) continue; disassemble(at); fn=createFunction(at,null);} 
      if(fn==null) continue;
      try{fn.setName(f[1],SourceType.USER_DEFINED);}catch(Exception e){println(s+" "+e);}
      int r=Integer.parseInt(f[2]),k=Integer.parseInt(f[3]); boolean v=f[4].equals("1");
      List<Variable> ps=new ArrayList<>(); if(k>16)k=16; if(v)k=0; 
      if(r==0||k==0||r==4){ for(int i=0;i<r+k;i++) ps.add(new ParameterImpl("p"+(i+1),n,currentProgram)); }
      else { for(int i=0;i<4+k;i++) ps.add(new ParameterImpl("p"+(i+1),n,currentProgram)); }
      fn.updateFunction(r>0?"__watcall":"__stackcall",new ReturnParameterImpl(n,currentProgram),ps,Function.FunctionUpdateType.DYNAMIC_STORAGE_ALL_PARAMS,true,SourceType.USER_DEFINED);
      fn.setVarArgs(v); if(!v) fn.setStackPurgeSize(Integer.parseInt(f[3])*4); }
    DecompInterface d=new DecompInterface(); d.openProgram(currentProgram);
    try(PrintWriter o=new PrintWriter(a[1])){ for(Function fn:L.getFunctions(true)){ DecompileResults r=d.decompileFunction(fn,60,monitor);
      o.println("// ==== "+fn.getEntryPoint()+" "+fn.getName()); o.println(r!=null&&r.decompileCompleted()?r.getDecompiledFunction().getC():"// failed"); } }
  }
}
