#pragma once
// Scalar 2-D reference for EchoLoom. Units mm and microseconds.
// No third-party dependencies. This is a fixed experiment, not a field solver.
#include <algorithm>
#include <cmath>
#include <cstdlib>
#include <fstream>
#include <iomanip>
#include <iostream>
#include <stdexcept>
#include <string>
#include <vector>

using Field = std::vector<double>;
constexpr double dt = .005;
constexpr int steps = 2600;
constexpr int channels = 16;
constexpr int width = 121, height = 96, pixels = width * height;
constexpr int stride = 5;
constexpr double pi = 3.14159265358979323846;
constexpr double upper = 2.4, solid = 5.9;


struct Wave {
  Field prev, now, next;
  explicit Wave(int count): prev(count), now(count), next(count) {}
  void rotate() { prev.swap(now); now.swap(next); }
};

struct Domain {
  const int scale, nx, nz, size;
  Field reference, inclusion, history, damping;
  std::vector<int> probe, roi;
  Domain(int s, double anomalyX, double anomalyZ, double radius, double ratio): scale(s), nx(48*s+1), nz(38*s+1), size(nx*nz),
    reference(size), inclusion(size), history(size), damping(size) {
    if (solid*dt*s > 0.6) throw std::runtime_error("CFL limit");
    for (int j=0; j<nz; ++j) for (int i=0; i<nx; ++i) {
      const int k=j*nx+i;
      const double x=double(i)/s-24, z=double(j)/s-9;
      const double edge=std::min({i,j,nx-1-i,nz-1-j})/double(s);
      // Nodes at depth zero use the solid speed.
      const double c=z<0?upper:solid;
      const double loss=.18*std::pow(std::max(0.,1-edge/4),2);
      const double contrast=std::hypot(x-anomalyX,z-anomalyZ)<=radius+1e-10 ? ratio : 1.;
      damping[k]=1/(1+loss);
      history[k]=1-loss;
      reference[k]=std::pow(dt*s*c,2)/12;
      inclusion[k]=reference[k]*contrast*contrast;
    }
    for (int i=0;i<channels;i++) probe.push_back(6*s*nx+std::lround((24+i-7.5)*s));
    for (int z=0;z<height;z++) for (int x=0;x<width;x++)
      roi.push_back((14*s+z*s/5)*nx+12*s+x*s/5);
  }
  inline double lap(const Field &u,int k) const {
    return 16*(u[k-1]+u[k+1]+u[k-nx]+u[k+nx])-60*u[k]
      -(u[k-2]+u[k+2]+u[k-2*nx]+u[k+2*nx]);
  }
  void advance(Wave &w,const Field &speed) const {
    for (int j=2;j<nz-2;++j) {
      const int end=(j+1)*nx-2;
      for (int k=j*nx+2;k<end;++k)
        w.next[k]=(2*w.now[k]-history[k]*w.prev[k]+speed[k]*lap(w.now,k))*damping[k];
    }
  }
};

static double excitation(double us) {
  const double w=pi*2*(us-1.);
  return (1-2*w*w)*std::exp(-w*w);
}
