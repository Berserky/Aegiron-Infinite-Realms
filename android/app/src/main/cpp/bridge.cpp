#include <jni.h>
#include <llama.h>
#include <string>
#include <vector>
#include <mutex>
#include <memory>
#include <stdexcept>
static std::mutex lock;
static llama_model * model=nullptr;
static std::string loaded;
static bool initialized=false;
static std::string bytes(JNIEnv* e,jbyteArray b){std::string s(e->GetArrayLength(b),'\0'); e->GetByteArrayRegion(b,0,s.size(),reinterpret_cast<jbyte*>(s.data()));return s;}
static void fail(JNIEnv* e,const char* msg){e->ThrowNew(e->FindClass("java/lang/IllegalStateException"),msg);}
extern "C" JNIEXPORT void JNICALL Java_com_aegiron_realms_MainActivity_unloadModel(JNIEnv*,jclass){std::lock_guard<std::mutex> guard(lock);if(model){llama_model_free(model);model=nullptr;loaded.clear();}}
extern "C" JNIEXPORT jbyteArray JNICALL Java_com_aegiron_realms_MainActivity_generate(JNIEnv* e,jclass,jbyteArray path,jbyteArray input){
 std::lock_guard<std::mutex> guard(lock);
 try{
  if(!initialized){llama_backend_init();initialized=true;}
  auto p=bytes(e,path);if(!model||loaded!=p){if(model)llama_model_free(model);auto mp=llama_model_default_params();mp.n_gpu_layers=0;model=llama_model_load_from_file(p.c_str(),mp);if(!model)throw std::runtime_error("No se pudo cargar GGUF");loaded=p;}
  auto cp=llama_context_default_params();cp.n_ctx=4096;cp.n_batch=4096;cp.n_ubatch=128;cp.n_threads=4;cp.n_threads_batch=4;
  std::unique_ptr<llama_context,decltype(&llama_free)> ctx(llama_init_from_model(model,cp),llama_free);if(!ctx)throw std::runtime_error("Memoria insuficiente o contexto incompatible");
  auto vocab=llama_model_get_vocab(model);std::string user=bytes(e,input);for(size_t i=0;(i=user.find("<|",i))!=std::string::npos;){user.replace(i,2,"[|");i+=2;}
  std::string prompt="<|im_start|>user\n"+user+"<|im_end|>\n<|im_start|>assistant\n";
  std::vector<llama_token> tokens(4096);int n=llama_tokenize(vocab,prompt.data(),prompt.size(),tokens.data(),tokens.size(),false,true);if(n<=0||n>3600)throw std::runtime_error("Contexto demasiado largo: acorta notas o acción");tokens.resize(n);
  if(llama_decode(ctx.get(),llama_batch_get_one(tokens.data(),tokens.size()))!=0)throw std::runtime_error("Error procesando contexto");
  std::unique_ptr<llama_sampler,decltype(&llama_sampler_free)> sampler(llama_sampler_chain_init(llama_sampler_chain_default_params()),llama_sampler_free);llama_sampler_chain_add(sampler.get(),llama_sampler_init_top_k(40));llama_sampler_chain_add(sampler.get(),llama_sampler_init_top_p(0.92f,1));llama_sampler_chain_add(sampler.get(),llama_sampler_init_temp(0.75f));llama_sampler_chain_add(sampler.get(),llama_sampler_init_dist(LLAMA_DEFAULT_SEED));
  std::string out;for(int i=0;i<350;i++){auto t=llama_sampler_sample(sampler.get(),ctx.get(),-1);if(llama_vocab_is_eog(vocab,t))break;char buffer[512];int count=llama_token_to_piece(vocab,t,buffer,sizeof(buffer),0,false);if(count>0&&count<=static_cast<int>(sizeof(buffer)))out.append(buffer,count);else if(count>static_cast<int>(sizeof(buffer)))throw std::runtime_error("Token demasiado largo");if(llama_decode(ctx.get(),llama_batch_get_one(&t,1))!=0)break;}
  if(out.empty())throw std::runtime_error("Modelo sin respuesta");auto result=e->NewByteArray(out.size());e->SetByteArrayRegion(result,0,out.size(),reinterpret_cast<const jbyte*>(out.data()));return result;
 }catch(const std::exception& ex){fail(e,ex.what());return nullptr;}
}
