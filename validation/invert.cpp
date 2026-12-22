// Discrete waveform library search for the fixed 16-element synthetic test.
// Two transmitters for fitting; the third is never used in the fit objective.
#include "domain.hpp"
#include <sstream>
#include <chrono>
#include <array>

constexpr int samples = steps/2;
constexpr int shotlist[3] = {1,14,7};
using Record = std::array<Field,3>;
static Record observations(const char* path) {
  std::ifstream file(path);
  Record data;
  std::string line,cell;
  std::getline(file,line);
  std::string header="time_us";
  for (int tx=0;tx<channels;++tx)for(int rx=0;rx<channels;++rx)
    header+=",T"+std::to_string(tx)+"R"+std::to_string(rx);
  if(line.size() && line.back()=='\r')line.pop_back();
  if(line!=header)throw std::runtime_error("input header");
  for(int k=0;k<samples;k++){
    if(!std::getline(file,line))throw std::runtime_error("truncated input");
    std::istringstream row(line);
    std::getline(row,cell,',');
    if(std::abs(std::stod(cell)-((2*k+2)*dt-1))>1e-8)throw std::runtime_error("time grid");
    for(int i=0;i<channels;i++) for(int j=0;j<channels;j++){
      if(!std::getline(row,cell,','))throw std::runtime_error("missing channel");
      for(int m=0;m<3;m++)if(i==shotlist[m]){
        const auto v=std::stod(cell);
        if(!std::isfinite(v))throw std::runtime_error("input value");
        data[m].push_back(v);
      }
    }
  }
  return data;
}
static Field simulate(const Domain &dom,int tx,const Field &speed){
  Wave wave(dom.size);
  Field result;
  result.reserve(samples*channels);
  for(int t=0;t<steps;t++){
    dom.advance(wave,speed);
    wave.next[dom.probe[tx]]+=excitation((t+1)*dt)*dom.scale*dom.scale*dt*dt;
    if(t%2==1)for(int rx=0;rx<channels;rx++)
      result.push_back(wave.next[dom.probe[rx]]);
    wave.rotate();
  }
  return result;
}

int main(int argc,char** argv)try{
  if(argc!=5)throw std::runtime_error("invert OBS.csv NEW.csv FIRST END");
  const int first=std::stoi(argv[3]),end=std::stoi(argv[4]);
  if(first<0||end>1485||first>=end)throw std::runtime_error("range");
  if(std::ifstream(argv[2]))throw std::runtime_error("output exists");
  const Record obs=observations(argv[1]);
  const auto start=std::chrono::steady_clock::now();
  const Domain hom(10,0,0,0,1);
  Record base;
  for(int i=0;i<3;i++)base[i]=simulate(hom,shotlist[i],hom.reference);
  std::ofstream out(argv[2]);
  out<<std::setprecision(14)<<"index,x_mm,z_mm,r_mm,ratio,fit,held,elapsed_s"<<std::endl;
  for(int id=first;id<end;id++){
    const double x=2+0.5*((id/15)%9),z=12+0.5*(id/135);
    const double r=0.4+0.2*((id/3)%5),ratio=.75+.1*(id%3);
    const Domain dom(10,x,z,r,ratio);
    double error[2]={},energy[2]={};
    for(int i=0;i<3;i++){
      const auto field=simulate(dom,shotlist[i],dom.inclusion);
      const int held=(i==2);
      for(int k=0;k<samples*channels;k++){
        // Exclude the reciprocal of any held-out pair.
        const int rx=k%channels;
        if(held?(rx==1||rx==14):rx==7)continue;
        const double d=field[k]-base[i][k]-obs[i][k];
        error[held]+=d*d;
        energy[held]+=obs[i][k]*obs[i][k];
      }
    }
    const double fit=std::sqrt(error[0]/energy[0]),held=std::sqrt(error[1]/energy[1]);
    if(!std::isfinite(fit+held))throw std::runtime_error("nonfinite residual");
    const auto seconds=std::chrono::duration<double>(std::chrono::steady_clock::now()-start).count();
    out<<id<<","<<x<<","<<z<<","<<r<<","<<ratio<<","<<fit<<","<<held<<","<<seconds<<std::endl;
    if(!out)throw std::runtime_error("write failed");
  }
  return 0;
}catch(const std::exception &e){std::cerr<<e.what()<<std::endl;return 1;}
