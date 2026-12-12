package com.aegiron.realms;
public class ArtFeedbackTest{
 static void check(boolean v,String name){if(!v)throw new AssertionError(name);System.out.println("PASS "+name);}
 public static void main(String[] args){
 String userLog="encode_prompt completed in 8.67 s --- executor.cpp:249\nsampling started: method=euler_a, steps=12 --- sampling.cpp:59\n[E] Configured host weight limit exceeded. Requested 3051822112 bytes, 1073741824 bytes available, 0 bytes resident, max_ram is 1073741824 bytes\n[E] unet segment 1/1 (graph) failed during weight preparation";
 check(ArtFeedback.failure(userLog,1).startsWith("Memoria insuficiente"),"actual device failure classified");
 check(!ArtFeedback.failure(userLog,1).contains("3051822112"),"no raw log in player message");
 check(ArtFeedback.stage(userLog,0)==2,"sampling detected");
 check(ArtFeedback.step("316/374\n3/12",12,0)==3,"step parsing");
 check(ArtFeedback.step("1/12",12,5)==5,"monotonic step");
 check(ArtFeedback.stage("encode_prompt completed",2)==2,"monotonic stage");
 check(ArtFeedback.failure("",137).contains("Android"),"killed process");
 check(ArtFeedback.failure("[E] ggml: ggml_vulkan: device lost on Vulkan0\n[E] vk::Queue::submit: ErrorDeviceLost",1).startsWith("Vulkan perdió"),"actual Vulkan regression");
 check(ArtFeedback.clean("\u001b[31merror\u001b[0m").equals("error"),"ANSI stripped");
 }
}
