#include <jni.h>
#include <llama.h>
#include <string>
#include <vector>
#include <mutex>
#include <memory>
#include <stdexcept>
#include <algorithm>
#include <atomic>
#include <chrono>
static std::mutex partialLock;static std::string partial;
static std::atomic<bool> stopRequested{false};
static std::atomic<int> stage{0}, produced{0};
static std::atomic<long long> deadline{0};
static long long nowMs(){return std::chrono::duration_cast<std::chrono::milliseconds>(std::chrono::steady_clock::now().time_since_epoch()).count();}
static bool aborted(void*){return stopRequested.load()||(deadline.load()>0&&nowMs()>deadline.load());}
static bool loadProgress(float,void*){return !aborted(nullptr);}
static void checkStop(){if(aborted(nullptr))throw std::runtime_error(stopRequested.load()?"Narración cancelada":"Tiempo máximo de narración alcanzado");}
extern "C" JNIEXPORT void JNICALL Java_com_aegiron_realms_MainActivity_prepareGeneration(JNIEnv*,jclass){stopRequested=false;stage=1;produced=0;deadline=nowMs()+150000;{std::lock_guard<std::mutex> g(partialLock);partial.clear();}}
extern "C" JNIEXPORT void JNICALL Java_com_aegiron_realms_MainActivity_cancelGeneration(JNIEnv*,jclass){stopRequested=true;}
extern "C" JNIEXPORT jint JNICALL Java_com_aegiron_realms_MainActivity_generationStage(JNIEnv*,jclass){return stage.load();}
extern "C" JNIEXPORT jint JNICALL Java_com_aegiron_realms_MainActivity_generatedTokens(JNIEnv*,jclass){return produced.load();}
static std::mutex lock;
static llama_model * model=nullptr;
static std::string loaded;
static bool initialized=false;
static std::string bytes(JNIEnv* e,jbyteArray b){std::string s(e->GetArrayLength(b),'\0'); e->GetByteArrayRegion(b,0,s.size(),reinterpret_cast<jbyte*>(s.data()));return s;}
static void fail(JNIEnv* e,const char* msg){e->ThrowNew(e->FindClass("java/lang/IllegalStateException"),msg);}
extern "C" JNIEXPORT void JNICALL Java_com_aegiron_realms_MainActivity_unloadModel(JNIEnv*,jclass){std::lock_guard<std::mutex> guard(lock);if(model){llama_model_free(model);model=nullptr;loaded.clear();}}
static void ensureModel(const std::string& p){checkStop();if(!initialized){llama_backend_init();initialized=true;}if(!model||loaded!=p){if(model){llama_model_free(model);model=nullptr;}auto mp=llama_model_default_params();mp.n_gpu_layers=0;mp.use_mmap=true;mp.progress_callback=loadProgress;model=llama_model_load_from_file(p.c_str(),mp);checkStop();if(!model)throw std::runtime_error("No se pudo cargar GGUF");loaded=p;}}
extern "C" JNIEXPORT void JNICALL Java_com_aegiron_realms_MainActivity_warmModel(JNIEnv* e,jclass,jbyteArray path){std::lock_guard<std::mutex> guard(lock);try{ensureModel(bytes(e,path));stage=4;}catch(const std::exception& ex){fail(e,ex.what());}}
extern "C" JNIEXPORT jbyteArray JNICALL Java_com_aegiron_realms_MainActivity_partialText(JNIEnv* e,jclass){std::lock_guard<std::mutex> guard(partialLock);auto b=e->NewByteArray(partial.size());e->SetByteArrayRegion(b,0,partial.size(),reinterpret_cast<const jbyte*>(partial.data()));return b;}
extern "C" JNIEXPORT jbyteArray JNICALL Java_com_aegiron_realms_MainActivity_generate(JNIEnv* e,jclass,jbyteArray path,jbyteArray input){
 std::lock_guard<std::mutex> guard(lock);
 try{
  checkStop();stage=1;ensureModel(bytes(e,path));
  stage=2;auto cp=llama_context_default_params();cp.n_ctx=4096;cp.n_batch=512;cp.n_ubatch=128;cp.n_threads=4;cp.n_threads_batch=4;cp.abort_callback=aborted;cp.abort_callback_data=nullptr;
  std::unique_ptr<llama_context,decltype(&llama_free)> ctx(llama_init_from_model(model,cp),llama_free);if(!ctx)throw std::runtime_error("Memoria insuficiente o contexto incompatible");
  auto vocab=llama_model_get_vocab(model);std::string user=bytes(e,input);for(size_t i=0;(i=user.find("<|",i))!=std::string::npos;){user.replace(i,2,"[|");i+=2;}
  std::string prompt="<|im_start|>user\n"+user+"<|im_end|>\n<|im_start|>assistant\n";
  std::vector<llama_token> tokens(4096);int n=llama_tokenize(vocab,prompt.data(),prompt.size(),tokens.data(),tokens.size(),false,true);if(n<=0||n>3600)throw std::runtime_error("Contexto demasiado largo: acorta notas o acción");tokens.resize(n);
  for(int offset=0;offset<n;offset+=512){checkStop();int count=std::min(512,n-offset);if(llama_decode(ctx.get(),llama_batch_get_one(tokens.data()+offset,count))!=0){checkStop();throw std::runtime_error("Error procesando contexto");}}checkStop();stage=3;
  std::unique_ptr<llama_sampler,decltype(&llama_sampler_free)> sampler(llama_sampler_chain_init(llama_sampler_chain_default_params()),llama_sampler_free);llama_sampler_chain_add(sampler.get(),llama_sampler_init_top_k(40));llama_sampler_chain_add(sampler.get(),llama_sampler_init_top_p(0.92f,1));llama_sampler_chain_add(sampler.get(),llama_sampler_init_temp(0.75f));llama_sampler_chain_add(sampler.get(),llama_sampler_init_dist(LLAMA_DEFAULT_SEED));
  std::string out;for(int i=0;i<220;i++){checkStop();auto t=llama_sampler_sample(sampler.get(),ctx.get(),-1);if(llama_vocab_is_eog(vocab,t))break;char buffer[512];int count=llama_token_to_piece(vocab,t,buffer,sizeof(buffer),0,false);if(count>0&&count<=static_cast<int>(sizeof(buffer)))out.append(buffer,count);else if(count>static_cast<int>(sizeof(buffer)))throw std::runtime_error("Token demasiado largo");{std::lock_guard<std::mutex> g(partialLock);partial=out;}produced=i+1;if(llama_decode(ctx.get(),llama_batch_get_one(&t,1))!=0){checkStop();throw std::runtime_error("Error al generar texto");}}
  checkStop();stage=4;if(out.empty())throw std::runtime_error("Modelo sin respuesta");auto result=e->NewByteArray(out.size());e->SetByteArrayRegion(result,0,out.size(),reinterpret_cast<const jbyte*>(out.data()));return result;
 }catch(const std::exception& ex){fail(e,ex.what());return nullptr;}
}
