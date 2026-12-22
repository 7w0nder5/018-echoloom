#include "domain.hpp"
int main(int argc,char** argv) try {
  if (argc!=3) throw std::runtime_error("migration SCALE OUTPUT.csv");
  const int scale=std::stoi(argv[1]);
  if (scale!=10 && scale!=20) throw std::runtime_error("scale must be 10 or 20");
  Domain dom(scale,4,14,0.8,0.85);
  std::vector<float> snapshot(pixels*(steps/stride));
  Field fmc(steps*channels*channels), image(pixels), illum(pixels), reverseEnergy(pixels);
  for(int tx=0;tx<channels;++tx) {
    Wave base(dom.size), actual(dom.size), reverse(dom.size);
    for(int t=0;t<steps;++t){
      dom.advance(base,dom.reference);
      dom.advance(actual,dom.inclusion);
      const double amplitude=excitation((t+1)*dt)*scale*scale*dt*dt;
      base.next[dom.probe[tx]]+=amplitude;
      actual.next[dom.probe[tx]]+=amplitude;
      if(t%stride==0){
        for(int m=0;m<pixels;m++){
          const int k=dom.roi[m];
          const double a=base.next[k]-2*base.now[k]+base.prev[k];
          snapshot[(t/stride)*pixels+m]=float(a);
          illum[m]+=a*a;
        }
      }
      for(int rx=0;rx<channels;rx++){
        const int k=dom.probe[rx];
        fmc[(t*channels+tx)*channels+rx]=actual.next[k]-base.next[k];
      }
      base.rotate();
      actual.rotate();
    }
    // Residual samples are time-reversed sources. Correlate with background
    // second differences only at stored times, with identical indexing per shot.
    for(int t=steps-1;t>=0;--t){
      dom.advance(reverse,dom.reference);
      for(int rx=0;rx<channels;++rx)
        reverse.next[dom.probe[rx]]+=fmc[(t*channels+tx)*channels+rx];
      if(t%stride==0)for(int m=0;m<pixels;m++){
        const double back=reverse.next[dom.roi[m]];
        image[m]+=double(snapshot[(t/stride)*pixels+m])*back;
        reverseEnergy[m]+=back*back;
      }
      reverse.rotate();
    }
    std::cout<<tx+1<<" / "<<channels<<std::endl;
  }
  std::ofstream rf(argv[2]);
  rf<<std::setprecision(12)<<"time_us";
  for(int tx=0;tx<channels;++tx)for(int rx=0;rx<channels;++rx)rf<<",T"<<tx<<"R"<<rx;
  rf<<"\n";
  // Every other sample: 100 MS/s. Remove the known source peak delay.
  for(int t=1;t<steps;t+=2){
    rf<<(t+1)*dt-1.;
    for(int q=0;q<channels*channels;q++)rf<<","<<fmc[t*channels*channels+q];
    rf<<"\n";
  }
  std::ofstream rtm(std::string(argv[2])+".rtm");
  rtm<<std::setprecision(12);
  for(int m=0;m<pixels;m++){
    const double denominator=std::sqrt(illum[m]*reverseEnergy[m]);
    rtm<<(denominator>0?image[m]/denominator:0.)<<"\n";
  }
  rf.close();rtm.close();
  if(!rf || !rtm)throw std::runtime_error("write failed");
  return 0;
} catch(const std::exception &e) {
  std::cerr<<e.what()<<"\n";return 1;
}
