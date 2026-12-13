package com.aegiron.realms;
public class ArtMemoryPolicyTest {
 private static void check(boolean condition,String name){if(!condition)throw new AssertionError(name);System.out.println("PASS: "+name);}
 public static void main(String[] args){
 long g=ArtMemoryPolicy.GB;
 check(ArtMemoryPolicy.weightBytes(ArtMemoryPolicy.liteHostBudgetGiB(2745))>=1334677792L,"regression: LITE UNet at 2745 MiB");
 check(ArtMemoryPolicy.liteHostBudgetGiB(2745)==1.5,"LITE weight floor");
 check(ArtMemoryPolicy.liteHostBudgetGiB(3584)==1.75,"LITE high margin");
 check(ArtMemoryPolicy.auxiliaryBudget(25*g)==10*g,"10 GB maximum");
 check(ArtMemoryPolicy.auxiliaryBudget(6*g)==5*g,"protect 1 GB free");
 check(ArtMemoryPolicy.auxiliaryBudget(g/2)==0,"never negative");
 check(ArtMemoryPolicy.diskFirstBudget(25*g)==23*g,"disk-first flexible quota reserves 2 GB");
 check(ArtMemoryPolicy.diskFirstBudget(g)==0,"disk-first reserve");
 check(ArtMemoryPolicy.gpuBudgetGiB(3437)==1.25,"reported device RAM conservative GPU budget");
 check(ArtMemoryPolicy.diskHostBudgetGiB(3437)==1.5,"reported device RAM bounded host budget");
 check(ArtMemoryPolicy.useDisk("extended",6000,"Q8"),"explicit disk mode");
 check(ArtMemoryPolicy.useDisk("adaptive",3200,"Q8"),"adaptive low RAM");
 check(!ArtMemoryPolicy.useDisk("performance",3200,"Q8"),"explicit performance");
 check(ArtMemoryPolicy.weightBudgetGiB(2300)==1.5,"low RAM segmented budget");
 check(ArtMemoryPolicy.weightBudgetGiB(3500)==2.0,"medium RAM segmented budget");
 check(ArtMemoryPolicy.weightBudgetGiB(4096)==3.0,"budget accommodates reported UNet");
 check(ArtMemoryPolicy.weightBytes(ArtMemoryPolicy.weightBudgetGiB(4096))>=3051822112L,"regression: screenshot UNet request fits 3 GiB");
 check(ArtMemoryPolicy.weightBudgetGiB(5000)==3.5,"high RAM weight budget");
 check(!ArtMemoryPolicy.allowPrefetch(4000)&&ArtMemoryPolicy.allowPrefetch(5600),"prefetch only with headroom");
 check(ArtMemoryPolicy.minimumRamMiB("Q8",true)==2300,"extended threshold");
 check(ArtMemoryPolicy.minimumRamMiB("LITE",true)==2400,"mobile preflight threshold");
 check(!ArtMemoryPolicy.stalled(239999,true)&&ArtMemoryPolicy.stalled(240000,true),"GPU inactivity deadline");
 check(!ArtMemoryPolicy.stalled(599999,false)&&ArtMemoryPolicy.stalled(600000,false),"CPU inactivity deadline");
 check(ArtMemoryPolicy.minimumRamMiB("Q8",false)==4500,"performance threshold");
 check(ArtMemoryPolicy.stopForDisk(10*g+1,10*g,20*g),"workspace cap");
 check(ArtMemoryPolicy.stopForDisk(0,10*g,g-1),"free-space reserve");
 check(!ArtMemoryPolicy.stopForDisk(g,10*g,12*g),"within limits");
 try{ArtMemoryPolicy.useDisk("unknown",4000,"Q8");throw new AssertionError("invalid profile");}catch(IllegalArgumentException expected){System.out.println("PASS: invalid profile rejected");}
 }
}
